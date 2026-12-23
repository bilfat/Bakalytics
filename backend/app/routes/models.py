"""Model analytics and audit metadata endpoint."""

from __future__ import annotations

from flask import Blueprint, current_app, request

from app.errors import ok_response


bp = Blueprint("models", __name__)


@bp.get("/models")
def get_models():
    svc = current_app.extensions["registry"].analytics_service
    category = request.args.get("category") or None
    return ok_response(svc.get_models_overview(category=category))
