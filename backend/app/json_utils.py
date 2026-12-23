"""Safe JSON serialization helpers for NumPy/Pandas scalars and NaN/Inf values."""

from __future__ import annotations

import math
from datetime import date, datetime
from typing import Any

import numpy as np


def sanitize_for_json(value: Any) -> Any:
    """Convert Python, NumPy, and datetime objects into valid JSON primitives."""
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    if isinstance(value, np.bool_):
        return bool(value)
    if isinstance(value, (int, np.integer)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        num = float(value)
        if math.isnan(num) or math.isinf(num):
            return None
        return num
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, np.ndarray):
        return [sanitize_for_json(v) for v in value.tolist()]
    if isinstance(value, dict):
        return {str(k): sanitize_for_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set, frozenset)):
        return [sanitize_for_json(v) for v in value]
    if isinstance(value, str):
        return value
    # Catch pandas NaT / NA gracefully
    try:
        if value != value:  # noqa: PLR0124
            return None
    except Exception:
        pass
    return str(value)
