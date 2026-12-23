"""Health and product catalog endpoints."""

from __future__ import annotations

from flask import Blueprint, current_app, request

from app.errors import ok_response


bp = Blueprint("health", __name__)


@bp.get("/health")
def health():
    registry = current_app.extensions["registry"]
    return ok_response(registry.health_payload())


@bp.get("/catalog")
def catalog():
    registry = current_app.extensions["registry"]
    purpose = request.args.get("purpose", "association").strip().lower()
    q = request.args.get("q", "").strip().lower()
    page = max(1, int(request.args.get("page", "1") or 1))
    page_size = max(1, min(200, int(request.args.get("page_size", "100") or 100)))
    raw_algs = request.args.get("algorithms", "").strip()
    requested_algs = [a.strip() for a in raw_algs.split(",") if a.strip()] if raw_algs else None
    raw_basket = request.args.get("basket", "").strip()
    basket_products = [b.strip() for b in raw_basket.split(",") if b.strip()] if raw_basket else None
    min_support = float(request.args.get("min_support", "0.01") or 0.01)
    min_confidence = float(request.args.get("min_confidence", "0.30") or 0.30)
    min_lift = float(request.args.get("min_lift", "1.0") or 1.0)
    lift_relation = request.args.get("lift_relation", "positive").strip().lower() or "positive"

    if registry.dataset_repo.is_ready:
        all_items = registry.dataset_repo.real_items
        coverage = "full"
        source_label = "The Bread Basket (93 produk terverifikasi, tanpa Adjustment)"
    else:
        # Fallback partial catalog from frequent itemsets if dataset missing
        freq_union: set[str] = set()
        for ad in (registry.eclat_adapter, registry.fp_adapter):
            for s in ad.itemsets:
                if s.size == 1:
                    freq_union.add(s.items[0])
        all_items = sorted(freq_union)
        coverage = "partial"
        source_label = "Frequent itemsets (30 produk; dataset mentah belum tersedia)"

    if q:
        filtered = [it for it in all_items if q in it.lower()]
    else:
        filtered = all_items

    total = len(filtered)
    start = (page - 1) * page_size
    chunk = filtered[start : start + page_size]

    items = []
    for name in chunk:
        if purpose == "clustering":
            items.append(
                {
                    "key": name.lower(),
                    "label": name,
                    "supported_algorithms": [
                        aid
                        for aid, ad in (
                            ("kmeans", registry.km_adapter),
                            ("agglomerative", registry.ah_adapter),
                        )
                        if ad.status == "ready"
                    ],
                }
            )
        else:
            flags = registry.association_service.get_catalog_flags(
                name,
                algorithms=requested_algs,
                min_support=min_support,
                min_confidence=min_confidence,
                min_lift=min_lift,
                lift_relation=lift_relation,
                basket_products=basket_products,
            )
            stats = (
                registry.dataset_repo.real_item_stats.get(name, {})
                if registry.dataset_repo.is_ready
                else {}
            )
            items.append(
                {
                    "key": name.lower(),
                    "label": name,
                    **stats,
                    **flags,
                }
            )

    return ok_response(
        {
            "purpose": purpose,
            "items": items,
            "coverage": coverage,
            "source_label": source_label,
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, (total + page_size - 1) // page_size),
        }
    )
