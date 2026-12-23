"""Application configuration resolved independently of the working directory."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[2]


def _resolve_path(raw: str | None, default_rel: str) -> Path:
    candidate = Path(raw) if raw else Path(default_rel)
    if not candidate.is_absolute():
        candidate = REPO_ROOT / candidate
    return candidate.resolve()


@dataclass(frozen=True)
class Settings:
    repo_root: Path
    model_root: Path
    dataset_path: Path
    schema_config_path: Path
    max_upload_bytes: int
    max_upload_rows: int
    service_name: str = "bakalytics-api"
    api_prefix: str = "/api/v1"

    @classmethod
    def from_env(cls, overrides: dict | None = None) -> "Settings":
        ov = overrides or {}
        model_root = Path(
            ov.get("MODEL_ROOT")
            or _resolve_path(os.getenv("BAKALYTICS_MODEL_ROOT"), "model")
        ).resolve()
        dataset_path = Path(
            ov.get("DATASET_PATH")
            or _resolve_path(
                os.getenv("BAKALYTICS_DATASET_PATH"),
                "model/dataset/bakery_sales_revised.csv",
            )
        ).resolve()
        schema_config_path = Path(
            ov.get("SCHEMA_CONFIG_PATH")
            or _resolve_path(
                os.getenv("BAKALYTICS_SCHEMA_CONFIG_PATH"),
                "backend/config/model_schema.json",
            )
        ).resolve()
        max_upload_bytes = int(
            ov.get("MAX_UPLOAD_BYTES")
            or os.getenv("BAKALYTICS_MAX_UPLOAD_BYTES", "10485760")
        )
        max_upload_rows = int(
            ov.get("MAX_UPLOAD_ROWS")
            or os.getenv("BAKALYTICS_MAX_UPLOAD_ROWS", "20000")
        )
        return cls(
            repo_root=REPO_ROOT,
            model_root=model_root,
            dataset_path=dataset_path,
            schema_config_path=schema_config_path,
            max_upload_bytes=max_upload_bytes,
            max_upload_rows=max_upload_rows,
        )
