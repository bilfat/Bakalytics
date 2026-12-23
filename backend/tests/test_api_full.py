"""Comprehensive backend tests covering UT-01..UT-18 and all 20 /api/v1 endpoints."""

from __future__ import annotations

import io
import json
import math
import zipfile
from pathlib import Path

import numpy as np
import pytest
from openpyxl import load_workbook

from app import create_app
from app.json_utils import sanitize_for_json
from app.services.association_service import parse_frozenset_str
from app.services.export_service import export_csv_bytes, export_xlsx_bytes, sanitize_cell


def test_health_and_cwd_independence(monkeypatch, tmp_path):
    """UT-01: Manifest loads properly even from a different CWD."""
    monkeypatch.chdir(tmp_path)
    app = create_app()
    client = app.test_client()
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.get_json()
    assert body["ok"] is True
    assert body["data"]["status"] == "ready"
    assert body["data"]["dataset"]["status"] == "ready"
    assert body["data"]["dataset"]["rows"] == 20507
    assert len(body["data"]["algorithms"]) == 4
    assert all(a["status"] == "ready" for a in body["data"]["algorithms"])


def test_incomplete_schema_degrades_gracefully(tmp_path):
    """UT-02: Missing model/schema degrades capability with reason instead of guessing."""
    bad_schema = tmp_path / "empty_schema.json"
    bad_schema.write_text(json.dumps({"clustering": {"features": {"jumlah_item": {"train_min": 1, "train_max": 11}}, "models": {}}, "association": {"methods": {}}}), encoding="utf-8")
    app = create_app({"SCHEMA_CONFIG_PATH": str(bad_schema), "MODEL_ROOT": str(tmp_path / "no_models")})
    res = app.test_client().get("/api/v1/health")
    assert res.status_code == 200
    body = res.get_json()
    assert body["data"]["status"] == "degraded"
    km = next(a for a in body["data"]["algorithms"] if a["id"] == "kmeans")
    assert km["status"] == "unavailable"
    assert km["capabilities"]["manual"]["reason"]


def test_nan_and_numpy_json_serialization():
    """UT-15: NaN/Inf/NumPy scalars serialize cleanly to JSON."""
    payload = {
        "i": np.int64(42),
        "f": np.float64(3.14),
        "b": np.bool_(True),
        "nan": float("nan"),
        "inf": float("inf"),
        "arr": np.array([1, 2, 3]),
    }
    clean = sanitize_for_json(payload)
    assert clean == {"i": 42, "f": 3.14, "b": True, "nan": None, "inf": None, "arr": [1, 2, 3]}
    encoded = json.dumps(clean, allow_nan=False)
    assert "null" in encoded


def test_catalog_93_items_no_adjustment(client):
    """Decision #2: /catalog?purpose=association returns 93 real items excluding Adjustment."""
    res = client.get("/api/v1/catalog?purpose=association&page_size=200")
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["coverage"] == "full"
    assert data["total"] == 93
    labels = [x["label"] for x in data["items"]]
    assert "Adjustment" not in labels
    toast = next(x for x in data["items"] if x["label"] == "Toast")
    assert toast["has_rules"] is True
    assert toast["in_frequent_itemsets"] is True
    coke = next(x for x in data["items"] if x["label"] == "Coke")
    assert coke["in_frequent_itemsets"] is True
    assert coke["has_rules"] is False


def test_dashboard_and_dataset_endpoints(client):
    """UT-13 & UT-14: Accurate KPIs and whole-basket preservation on product search."""
    dash = client.get("/api/v1/dashboard")
    assert dash.status_code == 200
    d = dash.get_json()["data"]
    assert d["kpis"]["total_transactions"] == 9465
    assert d["kpis"]["unique_products"] == 93
    assert d["top_products"][0]["item"] == "Coffee"

    # Filtered dashboard
    dash_wk = client.get("/api/v1/dashboard?day_type=weekend")
    assert dash_wk.status_code == 200
    assert dash_wk.get_json()["data"]["kpis"]["weekend_share"] == pytest.approx(1.0)

    # Dataset info
    info = client.get("/api/v1/dataset/info")
    assert info.status_code == 200
    assert info.get_json()["data"]["stats"]["rows"] == 20507

    # Whole basket preserved when searching by product (Transaction 7 has Medialuna, Pastry, Coffee, Tea)
    tx_rows = client.get("/api/v1/dataset/rows?view=transactions&q=Medialuna&page_size=5")
    assert tx_rows.status_code == 200
    items = tx_rows.get_json()["data"]["items"]
    assert len(items) > 0
    tx7 = next(r for r in items if r["transaction_id"] == "7")
    assert "Coffee" in tx7["items"] and "Tea" in tx7["items"] and "Medialuna" in tx7["items"]

    # Transaction detail + 404
    det = client.get("/api/v1/dataset/transactions/7")
    assert det.status_code == 200
    assert det.get_json()["data"]["jumlah_item"] == 4
    assert client.get("/api/v1/dataset/transactions/999999").status_code == 404


def test_clustering_labels_consistency_and_out_of_range(client):
    """UT-03, UT-04, UT-05, UT-18, Decision #3 & #4."""
    schema = client.get("/api/v1/clustering/schema")
    assert schema.status_code == 200
    assert schema.get_json()["data"]["batch_template"]["required_columns"] == [
        "transaction_id", "product", "quantity", "date_time"
    ]

    profiles = client.get("/api/v1/clustering/profiles")
    assert profiles.status_code == 200
    profs = profiles.get_json()["data"]["algorithms"]
    km_labels = {p["cluster_id"]: p["label"] for p in profs["kmeans"]["profiles"]}
    assert km_labels == {0: "Pagi item sedikit", 1: "Sore item sedikit", 2: "Siang item banyak"}
    km_display = {p["cluster_id"]: p["display_label"] for p in profs["kmeans"]["profiles"]}
    assert km_display == {
        0: "Pembelian Pagi Hari",
        1: "Pembelian Sore Hari",
        2: "Pembelian Lebih Banyak di Siang Hari",
    }
    ah_labels = {p["cluster_id"]: p["label"] for p in profs["agglomerative"]["profiles"]}
    assert ah_labels == {0: "Cluster 0", 1: "Cluster 1", 2: "Cluster 2"}
    ah_display = {p["cluster_id"]: p["display_label"] for p in profs["agglomerative"]["profiles"]}
    assert ah_display == {
        0: "Pembelian Lebih Banyak di Siang Hari",
        1: "Pembelian Ringan Siang–Sore Hari",
        2: "Pembelian Ringan Pagi Hari",
    }
    # Each cluster must have distinct characteristics, business_opportunity, and meaning
    for aid in ("kmeans", "agglomerative"):
        chars = [p.get("characteristics") for p in profs[aid]["profiles"]]
        opps = [p.get("business_opportunity") for p in profs[aid]["profiles"]]
        meanings = [p.get("meaning") for p in profs[aid]["profiles"]]
        assert all(chars) and len(set(chars)) == 3
        assert all(opps) and len(set(opps)) == 3
        assert all(meanings) and len(set(meanings)) == 3

    # Manual vs Cart equivalence (UT-03) and determinism (UT-18)
    r_manual = client.post(
        "/api/v1/clustering/predict",
        json={"mode": "manual", "jumlah_item": 3, "jam_transaksi": "10:15", "algorithms": ["kmeans", "agglomerative"]},
    )
    r_cart = client.post(
        "/api/v1/clustering/predict",
        json={
            "mode": "cart",
            "items": [{"product": "Coffee", "quantity": 2}, {"product": "Bread", "quantity": 1}],
            "jam_transaksi": "10:15",
            "algorithms": ["kmeans", "agglomerative"],
        },
    )
    assert r_manual.status_code == 200 and r_cart.status_code == 200
    m_data = r_manual.get_json()["data"]
    m_res = m_data["results"]
    c_res = r_cart.get_json()["data"]["results"]
    assert m_res["kmeans"]["cluster_id"] == c_res["kmeans"]["cluster_id"]
    assert m_res["agglomerative"]["cluster_id"] == c_res["agglomerative"]["cluster_id"]
    assert m_res["agglomerative"]["inference_strategy"] == "nearest_neighbor_reference"
    assert m_res["agglomerative"]["cluster_label"].startswith("Cluster ")
    assert m_data["comparison"] is not None
    assert m_data["comparison"]["alignment"] in {"serupa", "sebagian_serupa", "berbeda"}
    assert m_res["kmeans"]["display_label"] == km_display[m_res["kmeans"]["cluster_id"]]
    assert m_res["agglomerative"]["display_label"] == ah_display[m_res["agglomerative"]["cluster_id"]]

    # Corrected K-Means semantic check: 1 item at 10:00 -> Pagi; 1 item at 15:30 -> Sore; 5 items at 13:00 -> Siang
    pagi = client.post("/api/v1/clustering/predict", json={"mode": "manual", "jumlah_item": 1, "jam_transaksi": "10:00", "algorithms": ["kmeans"]}).get_json()["data"]["results"]["kmeans"]
    sore = client.post("/api/v1/clustering/predict", json={"mode": "manual", "jumlah_item": 1, "jam_transaksi": "15:30", "algorithms": ["kmeans"]}).get_json()["data"]["results"]["kmeans"]
    siang = client.post("/api/v1/clustering/predict", json={"mode": "manual", "jumlah_item": 5, "jam_transaksi": "13:00", "algorithms": ["kmeans"]}).get_json()["data"]["results"]["kmeans"]
    assert pagi["cluster_label"] == "Pagi item sedikit" and pagi["display_label"] == "Pembelian Pagi Hari"
    assert sore["cluster_label"] == "Sore item sedikit" and sore["display_label"] == "Pembelian Sore Hari"
    assert siang["cluster_label"] == "Siang item banyak" and siang["display_label"] == "Pembelian Lebih Banyak di Siang Hari"

    # Out-of-range jumlah_item > 11 succeeds with warning (Decision #3)
    oor = client.post("/api/v1/clustering/predict", json={"mode": "manual", "jumlah_item": 15, "jam_transaksi": "12:00", "algorithms": ["kmeans", "agglomerative"]})
    assert oor.status_code == 200
    oor_body = oor.get_json()
    assert oor_body["ok"] is True
    assert any(w["code"] == "OUT_OF_TRAINING_RANGE" for w in oor_body["warnings"])


def test_association_safe_parser_and_endpoints(client):
    """UT-07..UT-12: Safe frozenset parser, subset match, exclude existing, dedup, no_match, bundles."""
    assert parse_frozenset_str("frozenset({'Bread', 'Coffee'})") == frozenset({"Bread", "Coffee"})
    with pytest.raises(ValueError):
        parse_frozenset_str("frozenset(__import__('os').system('echo bad'))")
    with pytest.raises(ValueError):
        parse_frozenset_str("eval('1+1')")

    cfg = client.get("/api/v1/association/config").get_json()["data"]
    assert cfg["methods"]["fpgrowth"]["total_rules"] == 19
    assert cfg["methods"]["eclat"]["total_rules"] == 19

    # Query all FP-Growth rules (all 19 retained including lift < 1.2)
    rq = client.post("/api/v1/association/rules/query", json={"algorithms": ["fpgrowth"], "page_size": 50})
    assert rq.status_code == 200
    assert rq.get_json()["data"]["total"] == 19

    # Recommend Toast -> Coffee with cross-method dedup (UT-09)
    rec = client.post("/api/v1/association/recommend", json={"products": ["Toast"], "algorithms": ["eclat", "fpgrowth"]})
    assert rec.status_code == 200
    rec_d = rec.get_json()["data"]
    assert rec_d["status"] == "matched"
    coffee = next(r for r in rec_d["recommendations"] if r["product"] == "Coffee")
    assert coffee["algorithms"] == ["eclat", "fpgrowth"]
    assert coffee["evidence_count"] == 2

    # Exclude product already in basket (UT-08)
    rec_ex = client.post("/api/v1/association/recommend", json={"products": ["Toast", "Coffee"], "algorithms": ["eclat", "fpgrowth"]})
    assert rec_ex.status_code == 200
    assert all(r["product"] != "Coffee" for r in rec_ex.get_json()["data"]["recommendations"])

    # No rule match valid item (UT-10)
    rec_nm = client.post("/api/v1/association/recommend", json={"products": ["Coke"], "algorithms": ["eclat", "fpgrowth"]})
    assert rec_nm.status_code == 200
    assert rec_nm.get_json()["data"]["status"] == "no_match"

    # Unique bundles: 28 size-2 + 3 size-3 = 31 (UT-11)
    bd = client.post("/api/v1/association/bundles/query", json={"algorithms": ["eclat", "fpgrowth"], "page_size": 100})
    assert bd.status_code == 200
    bd_d = bd.get_json()["data"]
    assert bd_d["total"] == 31
    assert bd_d["size_summary"] == {"2": 28, "3": 3}


def test_batch_clustering_and_association_flows(client):
    """UT-16, UT-17, leading zeros, conflicting timestamps, mixed basket, typo flag, digest 409."""
    # Templates download
    t_cl = client.get("/api/v1/templates?task=clustering&format=csv")
    assert t_cl.status_code == 200 and b"transaction_id,product,quantity,date_time" in t_cl.data
    t_as = client.get("/api/v1/templates?task=association&format=xlsx")
    assert t_as.status_code == 200 and len(t_as.data) > 100

    # Valid clustering line-item CSV with leading zero ID & jumlah_item=12 (>11 warning)
    cl_csv = (
        "transaction_id,product,quantity,date_time\n"
        "00123,Coffee,2,2017-03-01T09:15:00\n"
        "00123,Bread,10,2017-03-01T09:15:00\n"
        "00124,Tea,1,2017-03-01T15:45:00\n"
    ).encode("utf-8")
    prev = client.post(
        "/api/v1/clustering/batch/preview",
        data={"file": (io.BytesIO(cl_csv), "cl.csv"), "algorithms": "kmeans,agglomerative"},
        content_type="multipart/form-data",
    )
    assert prev.status_code == 200
    pd_data = prev.get_json()["data"]
    assert pd_data["ready"] is True
    assert pd_data["summary"]["total_transactions"] == 2
    assert pd_data["sample_transactions"][0]["transaction_id"] == "00123"
    assert pd_data["sample_transactions"][0]["jumlah_item"] == 12
    assert any(w["code"] == "OUT_OF_TRAINING_RANGE" for w in pd_data["warnings"])

    # Digest mismatch returns 409
    bad_run = client.post(
        "/api/v1/clustering/batch/predict",
        data={
            "file": (io.BytesIO(cl_csv), "cl.csv"),
            "algorithms": "kmeans,agglomerative",
            "preview_digest": "wrongdigest",
        },
        content_type="multipart/form-data",
    )
    assert bad_run.status_code == 409

    # Valid run with matching digest
    good_run = client.post(
        "/api/v1/clustering/batch/predict",
        data={
            "file": (io.BytesIO(cl_csv), "cl.csv"),
            "algorithms": "kmeans,agglomerative",
            "preview_digest": pd_data["preview_digest"],
        },
        content_type="multipart/form-data",
    )
    assert good_run.status_code == 200
    run_d = good_run.get_json()["data"]
    assert run_d["results"][0]["transaction_id"] == "00123"
    assert run_d["results"][0]["out_of_range"] is True
    assert run_d["summary"] == {
        "total_uploaded_transactions": 2,
        "succeeded": 2,
        "failed": 0,
        "out_of_range_count": 1,
    }
    assert "kmeans" in run_d["by_algorithm"] and "agglomerative" in run_d["by_algorithm"]
    assert run_d["by_algorithm"]["kmeans"]["top_finding"]
    assert run_d["by_algorithm"]["kmeans"]["opportunity"]

    # Conflicting timestamps inside same transaction_id block preview
    conflict_csv = (
        "transaction_id,product,quantity,date_time\n"
        "00999,Coffee,1,2017-03-01T09:00:00\n"
        "00999,Bread,1,2017-03-01T14:00:00\n"
    ).encode("utf-8")
    conf_prev = client.post(
        "/api/v1/clustering/batch/preview",
        data={"file": (io.BytesIO(conflict_csv), "conflict.csv"), "algorithms": "kmeans"},
        content_type="multipart/form-data",
    )
    assert conf_prev.status_code == 200
    assert conf_prev.get_json()["data"]["ready"] is False

    # Association mixed basket (Toast + Coke) passes; typo (Croisnt) blocks preview
    as_ok_csv = (
        "transaction_id,products\n"
        '00101,"Toast, Coke"\n'
        '00102,"Coke"\n'
    ).encode("utf-8")
    as_prev = client.post(
        "/api/v1/association/batch/preview",
        data={"file": (io.BytesIO(as_ok_csv), "as.csv"), "algorithms": "eclat,fpgrowth"},
        content_type="multipart/form-data",
    )
    assert as_prev.status_code == 200
    apd = as_prev.get_json()["data"]
    assert apd["ready"] is True
    assert apd["summary"]["warning_count"] >= 1

    as_run = client.post(
        "/api/v1/association/batch/recommend",
        data={
            "file": (io.BytesIO(as_ok_csv), "as.csv"),
            "algorithms": "eclat,fpgrowth",
            "preview_digest": apd["preview_digest"],
        },
        content_type="multipart/form-data",
    )
    assert as_run.status_code == 200
    ar = as_run.get_json()["data"]["results"]
    assert ar[0]["transaction_id"] == "00101" and ar[0]["status"] == "matched"
    assert ar[1]["transaction_id"] == "00102" and ar[1]["status"] == "no_match"

    # Typo blocks preview
    as_bad_csv = 'transaction_id,products\n00201,"Croisnt"\n'.encode("utf-8")
    bad_as_prev = client.post(
        "/api/v1/association/batch/preview",
        data={"file": (io.BytesIO(as_bad_csv), "bad.csv"), "algorithms": "fpgrowth"},
        content_type="multipart/form-data",
    )
    assert bad_as_prev.status_code == 200
    assert bad_as_prev.get_json()["data"]["ready"] is False
    assert "Croisnt" in bad_as_prev.get_json()["data"]["errors"][0]["message"]


def test_association_user_decisions_and_workflows(client):
    """Verify Lift > 1 default, 3-tier catalog status, grouping, multi-antecedent, 5-tx batch, and bundle estimates."""
    # 1. Dynamic 3-tier catalog statuses (no hardcoded counts)
    cat = client.get("/api/v1/catalog?purpose=association&page_size=200").get_json()["data"]["items"]
    by_label = {item["label"]: item for item in cat}
    assert by_label["Toast"]["rule_status"] == "available"
    assert by_label["Toast"]["transaction_count"] == 318
    assert by_label["Tea"]["rule_status"] == "criteria_not_met"  # Lift 0.73 < 1
    assert by_label["Soup"]["rule_status"] == "criteria_not_met"  # Lift 0.96 < 1
    assert by_label["Bread"]["rule_status"] == "criteria_not_met"  # Multi-antecedent only
    assert by_label["Bread"]["multi_antecedent_only"] is True
    assert by_label["Coffee"]["rule_status"] == "no_rules"
    assert by_label["Coke"]["rule_status"] == "no_rules"
    assert by_label["Tshirt"]["rule_status"] == "no_rules"

    # 2. Default recommend excludes Lift <= 1 (Tea, Soup) and handles multi-antecedent cleanly
    tea_rec = client.post("/api/v1/association/recommend", json={"products": ["Tea"], "algorithms": ["eclat", "fpgrowth"]}).get_json()["data"]
    assert tea_rec["status"] == "no_match" and tea_rec["reason_code"] == "CRITERIA_NOT_MET"

    coffee_rec = client.post("/api/v1/association/recommend", json={"products": ["Coffee"], "algorithms": ["eclat", "fpgrowth"]}).get_json()["data"]
    assert coffee_rec["status"] == "no_match" and coffee_rec["reason_code"] == "NO_RULES_FOR_BASKET"

    in_basket = client.post("/api/v1/association/recommend", json={"products": ["Toast", "Coffee"], "algorithms": ["eclat", "fpgrowth"]}).get_json()["data"]
    assert in_basket["status"] == "no_match" and in_basket["reason_code"] == "ALL_RECOMMENDED_IN_BASKET"

    # Standalone Bread should NOT fire Bread+Cake / Bread+Pastry multi-antecedent rules
    bread_alone = client.post("/api/v1/association/recommend", json={"products": ["Bread"], "algorithms": ["eclat", "fpgrowth"], "lift_relation": "all", "min_lift": 0}).get_json()["data"]
    assert bread_alone["status"] == "no_match"

    # Multi-antecedent Bread + Cake with Lift < 1: excluded in positive default, returned only in all-rules mode
    bc_pos = client.post("/api/v1/association/recommend", json={"products": ["Bread", "Cake"], "algorithms": ["fpgrowth"]}).get_json()["data"]
    # Cake -> Coffee (lift 1.10) matches positively, NOT Bread+Cake -> Coffee (lift 0.898)
    assert len(bc_pos["recommendations"][0]["supporting_rules"]) == 1
    assert bc_pos["recommendations"][0]["supporting_rules"][0]["antecedent"] == ["Cake"]

    bc_all = client.post("/api/v1/association/recommend", json={"products": ["Bread", "Cake"], "algorithms": ["fpgrowth"], "lift_relation": "all", "min_lift": 0}).get_json()["data"]
    ants = [tuple(r["antecedent"]) for r in bc_all["recommendations"][0]["supporting_rules"]]
    assert ("Cake",) in ants and ("Bread", "Cake") in ants

    # Toast + Cake: 1 Coffee card with 2 distinct supporting rules (NOT summed confidence)
    tc = client.post("/api/v1/association/recommend", json={"products": ["Toast", "Cake"], "algorithms": ["eclat", "fpgrowth"]}).get_json()["data"]
    assert len(tc["recommendations"]) == 1
    coffee_card = tc["recommendations"][0]
    assert coffee_card["product"] == "Coffee"
    assert len(coffee_card["supporting_rules"]) == 2
    assert coffee_card["confidence"] == pytest.approx(0.7044, abs=0.001)  # NOT 0.704 + 0.527

    # 3. Grouped patterns deduplicate ECLAT + FP-Growth into 19 unique rules and separate positive/negative
    q_all = client.post("/api/v1/association/rules/query", json={"algorithms": ["eclat", "fpgrowth"], "lift_relation": "all", "page_size": 50}).get_json()["data"]
    assert q_all["total"] == 38 and q_all["grouped_total"] == 19
    assert q_all["summary"]["positive_count"] == 14
    assert q_all["summary"]["negative_count"] == 5

    q_pos = client.post("/api/v1/association/rules/query", json={"algorithms": ["eclat", "fpgrowth"], "lift_relation": "positive", "min_lift": 1.0, "page_size": 50}).get_json()["data"]
    assert q_pos["grouped_total"] == 14

    # 4. Synthetic 5-transaction batch CSV + duplicate product warning + consistent criteria
    five_csv = (
        "transaction_id,products\n"
        '00101,"Toast, Cake"\n'
        "00102,Coke\n"
        '00103,"Toast, Coke"\n'
        '00104,"Toast, Coffee"\n'
        "00105,Tshirt\n"
    ).encode("utf-8")
    p5 = client.post("/api/v1/association/batch/preview", data={"file": (io.BytesIO(five_csv), "five.csv"), "algorithms": "eclat,fpgrowth"}, content_type="multipart/form-data").get_json()["data"]
    assert p5["ready"] is True
    assert p5["summary"]["total_baskets"] == 5
    assert p5["effective_criteria"]["min_lift"] == 1.0
    assert p5["effective_criteria"]["lift_relation"] == "positive"

    r5 = client.post("/api/v1/association/batch/recommend", data={"file": (io.BytesIO(five_csv), "five.csv"), "algorithms": "eclat,fpgrowth", "preview_digest": p5["preview_digest"]}, content_type="multipart/form-data").get_json()["data"]
    assert r5["summary"]["matched"] == 2 and r5["summary"]["no_match"] == 3
    assert r5["summary"]["top_recommended_product"] == "Coffee"
    assert r5["summary"]["top_recommended_products"][0]["basket_count"] == 2

    # 5. Bundles: FP-Growth has exact count, ECLAT-only uses estimated count with flag
    b_fp = client.post("/api/v1/association/bundles/query", json={"algorithms": ["fpgrowth"], "page_size": 50}).get_json()["data"]
    assert b_fp["items"][0]["count"] == 852 and b_fp["items"][0]["count_is_estimated"] is False
    b_ec = client.post("/api/v1/association/bundles/query", json={"algorithms": ["eclat"], "page_size": 50}).get_json()["data"]
    assert b_ec["items"][0]["count"] == 852 and b_ec["items"][0]["count_is_estimated"] is True


def test_final_refinement_scenarios(client):
    """Verify equal/tie cluster batch summaries, Toast+Coffee preview note, custom product scopes, and bundle linked Lift."""
    # 1. Clustering batch with 3 clusters evenly distributed (1, 1, 1) -> Condition C (uniform, NO single forced leader)
    uniform_csv = (
        "transaction_id,product,quantity,date_time\n"
        "U01,Roti Cokelat,1,2017-03-01T10:00:00\n"
        "U02,Kopi Susu,1,2017-03-01T15:30:00\n"
        "U03,Roti Keju,5,2017-03-01T13:00:00\n"
    ).encode("utf-8")
    pu = client.post(
        "/api/v1/clustering/batch/preview",
        data={"file": (io.BytesIO(uniform_csv), "uniform.csv"), "algorithms": "kmeans"},
        content_type="multipart/form-data",
    ).get_json()["data"]
    assert pu["ready"] is True  # Custom products ("Roti Cokelat") succeed cleanly in clustering
    ru = client.post(
        "/api/v1/clustering/batch/predict",
        data={"file": (io.BytesIO(uniform_csv), "uniform.csv"), "algorithms": "kmeans", "preview_digest": pu["preview_digest"]},
        content_type="multipart/form-data",
    ).get_json()["data"]
    km_uni = ru["by_algorithm"]["kmeans"]
    assert km_uni["dominance_type"] == "uniform"
    assert "tersebar merata" in km_uni["top_finding"].lower()

    # 2. Clustering batch with 2 clusters tied for highest (1, 1, 0) -> Condition B (tie mentions BOTH)
    tie_csv = (
        "transaction_id,product,quantity,date_time\n"
        "T01,Roti Cokelat,1,2017-03-01T10:00:00\n"
        "T02,Roti Keju,1,2017-03-01T15:30:00\n"
    ).encode("utf-8")
    pt = client.post(
        "/api/v1/clustering/batch/preview",
        data={"file": (io.BytesIO(tie_csv), "tie.csv"), "algorithms": "kmeans"},
        content_type="multipart/form-data",
    ).get_json()["data"]
    rt = client.post(
        "/api/v1/clustering/batch/predict",
        data={"file": (io.BytesIO(tie_csv), "tie.csv"), "algorithms": "kmeans", "preview_digest": pt["preview_digest"]},
        content_type="multipart/form-data",
    ).get_json()["data"]
    km_tie = rt["by_algorithm"]["kmeans"]
    assert km_tie["dominance_type"] == "tie"
    assert "Pembelian Pagi Hari" in km_tie["top_finding"] and "Pembelian Sore Hari" in km_tie["top_finding"]

    # 3. Association batch with Roti Cokelat -> blocked as unrecognized catalog product
    roti_csv = "transaction_id,products\nA01,Roti Cokelat\n".encode("utf-8")
    pa_bad = client.post(
        "/api/v1/association/batch/preview",
        data={"file": (io.BytesIO(roti_csv), "roti.csv"), "algorithms": "fpgrowth"},
        content_type="multipart/form-data",
    ).get_json()["data"]
    assert pa_bad["ready"] is False
    assert "Roti Cokelat" in pa_bad["errors"][0]["message"]

    # 4. Association batch preview with Toast, Coffee -> ALL_RECOMMENDED_IN_BASKET message (NOT criteria failed!)
    tc_csv = 'transaction_id,products\n00104,"Toast, Coffee"\n00101,"Toast, Cake"\n'.encode("utf-8")
    ptc = client.post(
        "/api/v1/association/batch/preview",
        data={"file": (io.BytesIO(tc_csv), "tc.csv"), "algorithms": "eclat,fpgrowth"},
        content_type="multipart/form-data",
    ).get_json()["data"]
    assert ptc["ready"] is True
    b_map = {b["transaction_id"]: b for b in ptc["sample_baskets"]}
    assert b_map["00104"]["note"] == "Produk pelengkap yang sesuai sudah terdapat dalam transaksi."
    assert b_map["00101"]["note"] == "Produk memiliki rekomendasi yang dapat ditawarkan."

    # 5. Bundles: available_sizes stays [2, 3] when filtered to size=3, Coffee+Tea links Tea->Coffee (Lift < 1), Bread+Coffee has no linked rule
    b_sz3 = client.post(
        "/api/v1/association/bundles/query",
        json={"algorithms": ["fpgrowth"], "min_size": 3, "max_size": 3, "page_size": 50},
    ).get_json()["data"]
    assert b_sz3["available_sizes"] == [2, 3]

    b_all = client.post(
        "/api/v1/association/bundles/query",
        json={"algorithms": ["fpgrowth"], "min_size": 2, "max_size": 3, "page_size": 100},
    ).get_json()["data"]["items"]
    by_pair = {tuple(x["items"]): x for x in b_all}
    assert by_pair[("Bread", "Coffee")]["has_association_rule"] is False
    assert by_pair[("Bread", "Coffee")]["linked_rules"] == []
    ct = by_pair[("Coffee", "Tea")]
    assert ct["has_association_rule"] is True
    assert ct["linked_rules"][0]["lift"] == pytest.approx(0.7308, abs=0.001)
    assert ct["linked_rules"][0]["lift_relation"] == "negative"


def test_export_formula_injection_and_models_endpoint(client):
    """UT-17: CSV/XLSX formula-injection sanitization + GET /api/v1/models."""
    assert sanitize_cell("=CMD|' /C calc'!A0") == "'=CMD|' /C calc'!A0"
    assert sanitize_cell("+1+1") == "'+1+1"
    assert sanitize_cell(42) == 42

    res_csv = client.post(
        "/api/v1/exports/clustering",
        json={"format": "csv", "rows": [{"transaction_id": "001", "note": "=SUM(A1:A2)"}]},
    )
    assert res_csv.status_code == 200
    assert b"'=SUM(A1:A2)" in res_csv.data

    res_xlsx = client.post(
        "/api/v1/exports/clustering",
        json={
            "format": "xlsx",
            "columns": ["transaction_id", "note"],
            "rows": [{"transaction_id": "001", "note": "@HYPERLINK"}],
        },
    )
    assert res_xlsx.status_code == 200
    wb = load_workbook(io.BytesIO(res_xlsx.data))
    ws = wb.active
    assert ws.cell(2, 1).value == "001"
    assert ws.cell(2, 2).value == "'@HYPERLINK"

    models_res = client.get("/api/v1/models")
    assert models_res.status_code == 200
    m = models_res.get_json()["data"]
    assert m["clustering"]["models"]["kmeans"]["metrics"]["silhouette"] == pytest.approx(0.4186, abs=0.001)
    assert len(m["clustering"]["models"]["kmeans"]["k_evaluation"]) == 8
    assert len(m["clustering"]["models"]["agglomerative"]["linkage_comparison"]) == 4
    assert m["association"]["models"]["fpgrowth"]["execution_time_seconds"] == pytest.approx(0.0996, abs=0.0001)
    assert len(m["association"]["min_support_experiment"]) == 4
    assert len(m["unverified_items"]) == 2


def test_golden_notebook_cases(client):
    """Golden test cases verified directly against KMeans.ipynb, HAC.ipynb, FpGrowth.ipynb, and ECLAT."""
    # 1. KMeans.ipynb Cell 11 & Cell 46: Transactions 1..5 -> Cluster 0 (Pagi item sedikit)
    #    HAC.ipynb Cell 50: Transactions 1..5 -> [2, 2, 0, 2, 0]
    golden_clustering = [
        ("1", 1, "09:58", 0, 2),
        ("2", 2, "10:05", 0, 2),
        ("3", 3, "10:07", 0, 0),
        ("4", 1, "10:08", 0, 2),
        ("5", 3, "10:13", 0, 0),
        ("7", 4, "10:19", 2, 0),   # Siang/banyak item
        ("59", 1, "13:02", 1, 1),  # Sore item sedikit
    ]
    for tid, items, jam, exp_km, exp_ah in golden_clustering:
        res = client.post(
            "/api/v1/clustering/predict",
            json={
                "mode": "manual",
                "jumlah_item": items,
                "jam_transaksi": jam,
                "algorithms": ["kmeans", "agglomerative"],
            },
        )
        assert res.status_code == 200, tid
        r = res.get_json()["data"]["results"]
        assert r["kmeans"]["cluster_id"] == exp_km, f"KM mismatch tx {tid}"
        assert r["agglomerative"]["cluster_id"] == exp_ah, f"AH mismatch tx {tid}"

    # 2. FpGrowth.ipynb Cell 37 & Cell 44 + ECLAT Cell 33 golden rules
    rec_toast = client.post(
        "/api/v1/association/recommend",
        json={"products": ["Toast"], "algorithms": ["eclat", "fpgrowth"]},
    ).get_json()["data"]["recommendations"][0]
    assert rec_toast["product"] == "Coffee"
    assert rec_toast["confidence"] == pytest.approx(0.7044, abs=0.0005)
    assert rec_toast["lift"] == pytest.approx(1.4724, abs=0.0005)

    rec_pastry = client.post(
        "/api/v1/association/recommend",
        json={"products": ["Pastry"], "algorithms": ["fpgrowth"]},
    ).get_json()["data"]["recommendations"]
    pastry_map = {x["product"]: x for x in rec_pastry}
    assert pastry_map["Coffee"]["confidence"] == pytest.approx(0.5521, abs=0.0005)
    assert pastry_map["Bread"]["confidence"] == pytest.approx(0.3387, abs=0.0005)

    # Positive recommendation excludes negative-lift {Bread, Cake} -> {Coffee} (lift 0.8986)
    rec_bc_pos = client.post(
        "/api/v1/association/recommend",
        json={"products": ["Bread", "Cake"], "algorithms": ["fpgrowth"]},
    ).get_json()["data"]["recommendations"][0]
    assert rec_bc_pos["product"] == "Coffee"
    assert rec_bc_pos["confidence"] == pytest.approx(0.5270, abs=0.0005)
    assert all(e["antecedent"] != ["Bread", "Cake"] for e in rec_bc_pos["evidence"])

    # Full-exploration mode (lift_relation="all", min_lift=0) includes {Bread, Cake} -> {Coffee} (0.4299)
    rec_bc_all = client.post(
        "/api/v1/association/recommend",
        json={"products": ["Bread", "Cake"], "algorithms": ["fpgrowth"], "lift_relation": "all", "min_lift": 0},
    ).get_json()["data"]["recommendations"][0]
    assert rec_bc_all["product"] == "Coffee"
    assert rec_bc_all["confidence"] == pytest.approx(0.5270, abs=0.0005)
    ev_bc = next(e for e in rec_bc_all["evidence"] if e["antecedent"] == ["Bread", "Cake"])
    assert ev_bc["confidence"] == pytest.approx(0.4299, abs=0.0005)

    # Exact rule lookup for Bread + Cake -> Coffee
    exact_bc = client.post(
        "/api/v1/association/rules/query",
        json={"products": ["Bread", "Cake"], "match_mode": "exact", "algorithms": ["fpgrowth"]},
    ).get_json()["data"]["items"]
    assert len(exact_bc) == 1
    assert exact_bc[0]["confidence"] == pytest.approx(0.4299, abs=0.0005)

