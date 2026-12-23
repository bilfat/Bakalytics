"""Flask application factory for Bakalytics API."""

from __future__ import annotations

from flask import Flask, g, request
from werkzeug.exceptions import HTTPException

from app.config import Settings
from app.errors import ApiError, error_response, get_request_id
from app.registry import AppRegistry
from app.routes.association import bp as association_bp
from app.routes.batch_export import bp as batch_export_bp
from app.routes.clustering import bp as clustering_bp
from app.routes.dataset import bp as dataset_bp
from app.routes.health import bp as health_bp
from app.routes.models import bp as models_bp


def create_app(config_overrides: dict | None = None) -> Flask:
    settings = Settings.from_env(config_overrides)
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = settings.max_upload_bytes + 1024 * 1024

    registry = AppRegistry(settings)
    app.extensions["settings"] = settings
    app.extensions["registry"] = registry

    @app.before_request
    def _assign_request_id() -> None:
        g.request_id = request.headers.get("X-Request-Id") or None
        get_request_id()

    @app.after_request
    def _attach_headers(response):
        response.headers["X-Request-Id"] = get_request_id()
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.errorhandler(ApiError)
    def _handle_api_error(exc: ApiError):
        return error_response(exc.code, exc.message, exc.details, exc.status)

    @app.errorhandler(HTTPException)
    def _handle_http_error(exc: HTTPException):
        return error_response(
            code=f"HTTP_{exc.code}",
            message=exc.description or exc.name,
            status=exc.code or 500,
        )

    @app.errorhandler(Exception)
    def _handle_unexpected(exc: Exception):
        return error_response(
            code="INTERNAL_ERROR",
            message="Terjadi kesalahan internal pada server.",
            details={"type": type(exc).__name__},
            status=500,
        )

    prefix = settings.api_prefix
    for bp in (health_bp, dataset_bp, clustering_bp, association_bp, batch_export_bp, models_bp):
        app.register_blueprint(bp, url_prefix=prefix)

    return app
