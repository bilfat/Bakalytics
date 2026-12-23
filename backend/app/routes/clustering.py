"""Clustering schema, profiles, and single prediction endpoints."""

from __future__ import annotations

from flask import Blueprint, current_app, request

from app.errors import ApiError, ok_response


bp = Blueprint("clustering", __name__)
VALID_ALGS = ("kmeans", "agglomerative")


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
            f"Algoritma clustering harus salah satu dari {', '.join(VALID_ALGS)}.",
            status=400,
        )
    return algs


@bp.get("/clustering/schema")
def clustering_schema():
    svc = current_app.extensions["registry"].clustering_service
    mode = request.args.get("mode", "manual").strip().lower()
    algs = _parse_algorithms(request.args.get("algorithms"))
    return ok_response(svc.get_schema(mode=mode, algorithms=algs))


@bp.get("/clustering/profiles")
def clustering_profiles():
    svc = current_app.extensions["registry"].clustering_service
    algs = _parse_algorithms(request.args.get("algorithms"))
    return ok_response(svc.get_profiles(algorithms=algs))


@bp.post("/clustering/predict")
def clustering_predict():
    svc = current_app.extensions["registry"].clustering_service
    body = request.get_json(silent=True) or {}
    algs = _parse_algorithms(body.get("algorithms"))
    ready_any = any(svc.adapters[a].status == "ready" for a in algs if a in svc.adapters)
    if not ready_any:
        raise ApiError(
            "MODEL_UNAVAILABLE",
            "Tidak ada model clustering yang siap untuk dijalankan.",
            status=503,
        )
    try:
        data, warnings = svc.predict(algs, body)
    except ValueError as exc:
        raise ApiError("INVALID_INPUT", str(exc), status=422) from exc
    return ok_response(data, warnings=warnings)
