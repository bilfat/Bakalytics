"""Association config, rules query, single recommend, and bundles endpoints."""

from __future__ import annotations

from flask import Blueprint, current_app, request

from app.errors import ApiError, ok_response


bp = Blueprint("association", __name__)
VALID_ALGS = ("eclat", "fpgrowth")


def _parse_algorithms(raw) -> list[str]:
    if not raw:
        return list(VALID_ALGS)
    if isinstance(raw, str):
        algs = [a.strip().lower() for a in raw.split(",") if a.strip()]
    elif isinstance(raw, list):
        algs = [str(a).strip().lower() for a in raw if str(a).strip()]
    else:
        raise ApiError("INVALID_ALGORITHMS", "Parameter algorithms tidak valid.", status=400)
    invalid = [a for a in algs if a not in VALID_ALGS]
    if invalid or not algs:
        raise ApiError(
            "INVALID_ALGORITHMS",
            f"Algoritma asosiasi harus salah satu dari {', '.join(VALID_ALGS)}.",
            status=400,
        )
    return algs


def _parse_float(val, default: float, name: str, lo: float = 0.0, hi: float | None = None) -> float:
    if val is None or val == "":
        return default
    try:
        num = float(val)
    except (TypeError, ValueError) as exc:
        raise ApiError("INVALID_FILTER", f"{name} harus berupa angka.", status=400) from exc
    if num < lo or (hi is not None and num > hi):
        raise ApiError("INVALID_FILTER", f"{name} berada di luar rentang yang diizinkan.", status=400)
    return num


@bp.get("/association/config")
def association_config():
    svc = current_app.extensions["registry"].association_service
    return ok_response(svc.get_config())


@bp.post("/association/rules/query")
def query_rules():
    svc = current_app.extensions["registry"].association_service
    body = request.get_json(silent=True) or {}
    algs = _parse_algorithms(body.get("algorithms"))
    products = body.get("products") or []
    if not isinstance(products, list):
        raise ApiError("INVALID_INPUT", "products harus berupa array string.", status=400)
    match_mode = str(body.get("match_mode", "subset")).strip().lower()
    if match_mode not in ("exact", "subset"):
        raise ApiError("INVALID_INPUT", "match_mode harus 'exact' atau 'subset'.", status=400)
    lift_relation = str(body.get("lift_relation", "all")).strip().lower()
    if lift_relation not in ("all", "positive", "neutral", "negative"):
        raise ApiError("INVALID_FILTER", "lift_relation harus 'all', 'positive', 'neutral', atau 'negative'.", status=400)
    cons_products = body.get("consequent_products") or []
    if not isinstance(cons_products, list):
        raise ApiError("INVALID_INPUT", "consequent_products harus berupa array string.", status=400)
    data = svc.query_rules(
        algorithms=algs,
        products=[str(p) for p in products],
        consequent_products=[str(p) for p in cons_products],
        q=str(body.get("q") or ""),
        match_mode=match_mode,
        min_support=_parse_float(body.get("min_support"), 0.0, "min_support", 0.0, 1.0),
        min_confidence=_parse_float(body.get("min_confidence"), 0.0, "min_confidence", 0.0, 1.0),
        min_lift=_parse_float(body.get("min_lift"), 0.0, "min_lift", 0.0, None),
        lift_relation=lift_relation,
        sort=str(body.get("sort", "confidence_desc")),
        page=int(body.get("page", 1) or 1),
        page_size=int(body.get("page_size", 50) or 50),
    )
    return ok_response(data)


@bp.post("/association/recommend")
def recommend():
    svc = current_app.extensions["registry"].association_service
    body = request.get_json(silent=True) or {}
    algs = _parse_algorithms(body.get("algorithms"))
    products = body.get("products") or []
    if not isinstance(products, list) or not [p for p in products if str(p).strip()]:
        raise ApiError("INVALID_INPUT", "Pilih minimal satu produk untuk rekomendasi.", status=422)
    ready_any = any(svc.adapters[a].status == "ready" for a in algs if a in svc.adapters)
    if not ready_any:
        raise ApiError("MODEL_UNAVAILABLE", "Tidak ada model asosiasi yang siap.", status=503)
    lift_relation = str(body.get("lift_relation", "positive")).strip().lower()
    if lift_relation not in ("all", "positive", "neutral", "negative"):
        raise ApiError("INVALID_FILTER", "lift_relation harus 'all', 'positive', 'neutral', atau 'negative'.", status=400)
    data = svc.recommend(
        algorithms=algs,
        products=[str(p) for p in products],
        min_support=_parse_float(body.get("min_support"), 0.01, "min_support", 0.0, 1.0),
        min_confidence=_parse_float(body.get("min_confidence"), 0.30, "min_confidence", 0.0, 1.0),
        min_lift=_parse_float(body.get("min_lift"), 1.0, "min_lift", 0.0, None),
        lift_relation=lift_relation,
        sort=str(body.get("sort", "confidence_desc")),
        top_k=int(body.get("top_k", 10) or 10),
    )
    return ok_response(data)


@bp.post("/association/bundles/query")
def query_bundles():
    svc = current_app.extensions["registry"].association_service
    body = request.get_json(silent=True) or {}
    algs = _parse_algorithms(body.get("algorithms"))
    products = body.get("contains_products") or body.get("products") or []
    if not isinstance(products, list):
        raise ApiError("INVALID_INPUT", "contains_products harus berupa array string.", status=400)
    data = svc.query_bundles(
        algorithms=algs,
        min_size=int(body.get("min_size", 2) or 2),
        max_size=int(body.get("max_size", 3) or 3),
        min_support=_parse_float(body.get("min_support"), 0.0, "min_support", 0.0, 1.0),
        contains_products=[str(p) for p in products],
        sort=str(body.get("sort", "support_desc")),
        page=int(body.get("page", 1) or 1),
        page_size=int(body.get("page_size", 50) or 50),
    )
    return ok_response(data)
