"""Standard API error types and response envelope helpers."""

from __future__ import annotations

import uuid
from typing import Any

from flask import g, jsonify

from app.json_utils import sanitize_for_json


class ApiError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        status: int = 400,
        details: dict[str, Any] | list[Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status
        self.details = details or {}


def get_request_id() -> str:
    rid = getattr(g, "request_id", None)
    if not rid:
        rid = f"req_{uuid.uuid4().hex[:12]}"
        g.request_id = rid
    return rid


def ok_response(
    data: Any,
    warnings: list[str | dict[str, Any]] | None = None,
    status: int = 200,
):
    payload = {
        "ok": True,
        "data": sanitize_for_json(data),
        "request_id": get_request_id(),
        "warnings": sanitize_for_json(warnings or []),
    }
    return jsonify(payload), status


def error_response(
    code: str,
    message: str,
    details: dict[str, Any] | list[Any] | None = None,
    status: int = 400,
):
    payload = {
        "ok": False,
        "error": {
            "code": code,
            "message": message,
            "details": sanitize_for_json(details or {}),
        },
        "request_id": get_request_id(),
    }
    return jsonify(payload), status
