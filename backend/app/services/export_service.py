"""Safe CSV and XLSX export helpers with formula-injection neutralization."""

from __future__ import annotations

import csv
import io
from typing import Any

from openpyxl import Workbook


FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_cell(value: Any) -> Any:
    """Prevent spreadsheet formula injection while leaving numeric types intact."""
    if value is None:
        return ""
    if isinstance(value, (int, float, bool)):
        return value
    text = str(value)
    if text and text.startswith(FORMULA_PREFIXES):
        return "'" + text
    return text


def export_csv_bytes(rows: list[dict[str, Any]], columns: list[str] | None = None) -> bytes:
    buf = io.StringIO()
    cols = columns or (list(rows[0].keys()) if rows else [])
    writer = csv.DictWriter(buf, fieldnames=cols, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({c: sanitize_cell(row.get(c)) for c in cols})
    return buf.getvalue().encode("utf-8-sig")


def export_xlsx_bytes(
    rows: list[dict[str, Any]],
    sheet_name: str = "Results",
    columns: list[str] | None = None,
) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_name[:31]
    cols = columns or (list(rows[0].keys()) if rows else [])
    if cols:
        ws.append(cols)
        for row in rows:
            ws.append([sanitize_cell(row.get(c)) for c in cols])
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
