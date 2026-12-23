"""Templates, batch upload preview/run, and safe export endpoints."""

from __future__ import annotations

from flask import Blueprint, Response, current_app, request

from app.errors import ApiError, ok_response
from app.routes.association import _parse_algorithms as parse_assoc_algs
from app.routes.clustering import _parse_algorithms as parse_cluster_algs
from app.services.batch_service import generate_template
from app.services.export_service import export_csv_bytes, export_xlsx_bytes


bp = Blueprint("batch_export", __name__)


def _extract_upload() -> tuple[bytes, str]:
    f = request.files.get("file")
    if f is None or not f.filename:
        raise ApiError("MISSING_FILE", "File upload (.csv atau .xlsx) wajib disertakan.", status=422)
    return f.read(), f.filename


@bp.get("/templates")
def download_template():
    task = request.args.get("task", "clustering").strip().lower()
    fmt = request.args.get("format", "csv").strip().lower()
    if fmt not in ("csv", "xlsx"):
        raise ApiError("INVALID_FORMAT", "format harus 'csv' atau 'xlsx'.", status=400)
    data, filename, mimetype = generate_template(task, fmt)
    return Response(
        data,
        status=200,
        mimetype=mimetype,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@bp.post("/clustering/batch/preview")
def clustering_batch_preview():
    registry = current_app.extensions["registry"]
    file_bytes, filename = _extract_upload()
    algs = parse_cluster_algs(request.form.get("algorithms"))
    data = registry.batch_service.preview_clustering(file_bytes, filename, algs)
    return ok_response(data)


@bp.post("/clustering/batch/predict")
def clustering_batch_predict():
    registry = current_app.extensions["registry"]
    file_bytes, filename = _extract_upload()
    algs = parse_cluster_algs(request.form.get("algorithms"))
    digest = request.form.get("preview_digest", "").strip()
    data = registry.batch_service.run_clustering(file_bytes, filename, algs, digest)
    return ok_response(data, warnings=data.get("warnings", []))


@bp.post("/association/batch/preview")
def association_batch_preview():
    registry = current_app.extensions["registry"]
    file_bytes, filename = _extract_upload()
    algs = parse_assoc_algs(request.form.get("algorithms"))
    min_support = float(request.form.get("min_support", "0.01") or 0.01)
    min_confidence = float(request.form.get("min_confidence", "0.30") or 0.30)
    min_lift = float(request.form.get("min_lift", "1.0") or 1.0)
    lift_relation = str(request.form.get("lift_relation", "positive") or "positive").strip().lower()
    if lift_relation not in ("all", "positive", "neutral", "negative"):
        raise ApiError("INVALID_FILTER", "lift_relation harus 'all', 'positive', 'neutral', atau 'negative'.", status=400)
    data = registry.batch_service.preview_association(
        file_bytes,
        filename,
        algs,
        min_support=min_support,
        min_confidence=min_confidence,
        min_lift=min_lift,
        lift_relation=lift_relation,
    )
    return ok_response(data)


@bp.post("/association/batch/recommend")
def association_batch_recommend():
    registry = current_app.extensions["registry"]
    file_bytes, filename = _extract_upload()
    algs = parse_assoc_algs(request.form.get("algorithms"))
    digest = request.form.get("preview_digest", "").strip()
    min_support = float(request.form.get("min_support", "0.01") or 0.01)
    min_confidence = float(request.form.get("min_confidence", "0.30") or 0.30)
    min_lift = float(request.form.get("min_lift", "1.0") or 1.0)
    lift_relation = str(request.form.get("lift_relation", "positive") or "positive").strip().lower()
    if lift_relation not in ("all", "positive", "neutral", "negative"):
        raise ApiError("INVALID_FILTER", "lift_relation harus 'all', 'positive', 'neutral', atau 'negative'.", status=400)
    top_k = int(request.form.get("top_k", "5") or 5)
    data = registry.batch_service.run_association(
        file_bytes,
        filename,
        algs,
        digest,
        min_support=min_support,
        min_confidence=min_confidence,
        min_lift=min_lift,
        lift_relation=lift_relation,
        top_k=top_k,
    )
    return ok_response(data)


@bp.post("/exports/<kind>")
def export_snapshot(kind: str):
    if kind not in ("clustering", "association", "rules", "bundles"):
        raise ApiError("INVALID_EXPORT_KIND", f"Jenis ekspor '{kind}' tidak didukung.", status=400)
    body = request.get_json(silent=True) or {}
    fmt = str(body.get("format", "csv")).strip().lower()
    rows = body.get("rows")
    if not isinstance(rows, list):
        raise ApiError("INVALID_INPUT", "Field rows harus berupa array objek.", status=422)
    columns = body.get("columns") if isinstance(body.get("columns"), list) else None
    filename_base = f"bakalytics_{kind}_export"
    if fmt == "xlsx":
        data = export_xlsx_bytes(rows, sheet_name=kind.title(), columns=columns)
        return Response(
            data,
            status=200,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{filename_base}.xlsx"'},
        )
    data = export_csv_bytes(rows, columns=columns)
    return Response(
        data,
        status=200,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename_base}.csv"'},
    )
