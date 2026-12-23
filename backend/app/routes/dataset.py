"""Dashboard and dataset explorer endpoints."""

from __future__ import annotations

from flask import Blueprint, current_app, request

from app.errors import ApiError, ok_response


bp = Blueprint("dataset", __name__)


def _require_dataset():
    repo = current_app.extensions["registry"].dataset_repo
    if not repo.is_ready:
        raise ApiError(
            "DATASET_UNAVAILABLE",
            repo.reason or "Dataset belum tersedia.",
            status=503,
        )
    return repo


@bp.get("/dashboard")
def get_dashboard():
    registry = current_app.extensions["registry"]
    _require_dataset()
    date_from = request.args.get("from") or None
    date_to = request.args.get("to") or None
    day_type = request.args.get("day_type") or None
    if day_type and day_type not in ("all", "weekday", "weekend"):
        raise ApiError("INVALID_FILTER", "day_type harus 'all', 'weekday', atau 'weekend'.", status=400)
    data = registry.dashboard_service.build_dashboard(
        date_from=date_from,
        date_to=date_to,
        day_type=None if day_type == "all" else day_type,
    )
    return ok_response(data)


@bp.get("/dataset/info")
def dataset_info():
    repo = _require_dataset()
    return ok_response(repo.get_info())


@bp.get("/dataset/rows")
def dataset_rows():
    repo = _require_dataset()
    view = request.args.get("view", "items").strip().lower()
    if view not in ("items", "transactions"):
        raise ApiError("INVALID_VIEW", "Parameter view harus 'items' atau 'transactions'.", status=400)
    page = max(1, int(request.args.get("page", "1") or 1))
    page_size = max(1, min(100, int(request.args.get("page_size", "20") or 20)))
    data = repo.query_rows(
        view=view,
        q=request.args.get("q", ""),
        date_from=request.args.get("from") or None,
        date_to=request.args.get("to") or None,
        day_type=request.args.get("day_type") or None,
        period_day=request.args.get("period_day") or None,
        sort=request.args.get("sort", "default"),
        page=page,
        page_size=page_size,
    )
    return ok_response(data)


@bp.get("/dataset/transactions/<transaction_id>")
def dataset_transaction_detail(transaction_id: str):
    repo = _require_dataset()
    tx = repo.get_transaction(transaction_id)
    if tx is None:
        raise ApiError(
            "TRANSACTION_NOT_FOUND",
            f"Transaksi '{transaction_id}' tidak ditemukan.",
            status=404,
        )
    return ok_response(tx)
