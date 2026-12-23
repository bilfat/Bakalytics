"""Read-only repository for The Bread Basket CSV dataset."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd


REQUIRED_COLUMNS = ("Transaction", "Item", "date_time", "period_day", "weekday_weekend")


@dataclass
class DatasetSummary:
    rows: int
    unique_transactions_all: int
    unique_transactions_no_adjustment: int
    unique_items_all: int
    unique_items_no_adjustment: int
    adjustment_rows: int
    duplicate_tx_item_pairs: int
    null_count: int
    date_min: str
    date_max: str
    columns: list[dict[str, str]]


class DatasetRepository:
    """Loads bakery_sales_revised.csv once into memory, preserving string IDs."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.status = "unavailable"
        self.reason: str | None = None
        self.df: pd.DataFrame | None = None
        self.tx_df: pd.DataFrame | None = None
        self.real_items: list[str] = []
        self.real_items_lookup: dict[str, str] = {}
        self.real_item_stats: dict[str, dict[str, Any]] = {}
        self.summary: DatasetSummary | None = None
        self._load()

    def _load(self) -> None:
        if not self.path.exists():
            self.reason = f"Dataset tidak ditemukan di {self.path}."
            return
        try:
            df = pd.read_csv(self.path, dtype={"Transaction": str, "Item": str})
        except Exception as exc:
            self.reason = f"Gagal membaca dataset: {exc}"
            return

        missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
        if missing:
            self.reason = f"Kolom wajib dataset tidak lengkap: {', '.join(missing)}."
            return

        df = df.copy()
        df["Transaction"] = df["Transaction"].astype(str).str.strip()
        df["Item"] = df["Item"].astype(str).str.strip()
        df["date_time"] = df["date_time"].astype(str).str.strip()
        df["period_day"] = df["period_day"].astype(str).str.strip().str.lower()
        df["weekday_weekend"] = df["weekday_weekend"].astype(str).str.strip().str.lower()
        df["dt"] = pd.to_datetime(df["date_time"], format="%m/%d/%Y %H:%M", errors="coerce")
        if df["dt"].isna().any():
            # Fallback to flexible parse if needed
            mask = df["dt"].isna()
            df.loc[mask, "dt"] = pd.to_datetime(df.loc[mask, "date_time"], errors="coerce")

        df["date"] = df["dt"].dt.strftime("%Y-%m-%d")
        df["hour"] = df["dt"].dt.hour
        df["jam_decimal"] = df["dt"].dt.hour + df["dt"].dt.minute / 60.0
        df["is_adjustment"] = df["Item"] == "Adjustment"
        df["row_id"] = [f"r{idx + 1}" for idx in range(len(df))]

        tx_df = (
            df.groupby("Transaction", as_index=False, sort=False)
            .agg(
                date_time=("date_time", "first"),
                dt=("dt", "first"),
                date=("date", "first"),
                hour=("hour", "first"),
                jam_decimal=("jam_decimal", "first"),
                period_day=("period_day", "first"),
                weekday_weekend=("weekday_weekend", "first"),
                jumlah_item=("Item", "size"),
                unique_items=("Item", "nunique"),
                items=("Item", list),
                has_adjustment=("is_adjustment", "any"),
            )
        )
        # Stable numeric-aware sort while preserving original string ID
        tx_df["_sort_num"] = pd.to_numeric(tx_df["Transaction"], errors="coerce")
        tx_df = (
            tx_df.sort_values(["_sort_num", "Transaction"], na_position="last")
            .drop(columns=["_sort_num"])
            .reset_index(drop=True)
        )
        tx_df["items_display"] = tx_df["items"].apply(lambda lst: ", ".join(lst))

        real_df = df.loc[~df["is_adjustment"]]
        real_items = sorted(real_df["Item"].unique().tolist())
        n_real_tx = max(1, int(real_df["Transaction"].nunique()))
        item_tx_counts = real_df.groupby("Item")["Transaction"].nunique()
        item_row_counts = real_df["Item"].value_counts()
        ranked_items = sorted(
            real_items,
            key=lambda it: (-int(item_tx_counts.get(it, 0)), it),
        )
        rank_map = {it: idx + 1 for idx, it in enumerate(ranked_items)}

        self.real_items = real_items
        self.real_items_lookup = {item.lower(): item for item in real_items}
        self.real_item_stats = {
            it: {
                "transaction_count": int(item_tx_counts.get(it, 0)),
                "row_count": int(item_row_counts.get(it, 0)),
                "transaction_share": float(int(item_tx_counts.get(it, 0)) / n_real_tx),
                "popular_rank": int(rank_map[it]),
            }
            for it in real_items
        }
        self.df = df
        self.tx_df = tx_df
        self.summary = DatasetSummary(
            rows=int(len(df)),
            unique_transactions_all=int(df["Transaction"].nunique()),
            unique_transactions_no_adjustment=int(
                df.loc[~df["is_adjustment"], "Transaction"].nunique()
            ),
            unique_items_all=int(df["Item"].nunique()),
            unique_items_no_adjustment=int(len(real_items)),
            adjustment_rows=int(df["is_adjustment"].sum()),
            duplicate_tx_item_pairs=int(
                df.duplicated(subset=["Transaction", "Item"]).sum()
            ),
            null_count=int(df[list(REQUIRED_COLUMNS)].isna().sum().sum()),
            date_min=str(df["dt"].min().strftime("%Y-%m-%d")),
            date_max=str(df["dt"].max().strftime("%Y-%m-%d")),
            columns=[
                {"name": "Transaction", "type": "string", "description": "ID transaksi unik (string)."},
                {"name": "Item", "type": "string", "description": "Nama produk roti/minuman per baris."},
                {"name": "date_time", "type": "datetime", "description": "Waktu transaksi (MM/DD/YYYY HH:MM)."},
                {"name": "period_day", "type": "category", "description": "Periode waktu (morning/afternoon/evening/night)."},
                {"name": "weekday_weekend", "type": "category", "description": "Jenis hari (weekday/weekend)."},
            ],
        )
        self.status = "ready"
        self.reason = None

    @property
    def is_ready(self) -> bool:
        return self.status == "ready" and self.df is not None and self.tx_df is not None

    def normalize_real_item(self, name: str) -> str | None:
        return self.real_items_lookup.get(str(name).strip().lower())

    def get_info(self) -> dict[str, Any]:
        assert self.summary is not None
        return {
            "source": {
                "name": "The Bread Basket",
                "file": self.path.name,
                "period_start": self.summary.date_min,
                "period_end": self.summary.date_max,
            },
            "stats": {
                "rows": self.summary.rows,
                "unique_transactions_all": self.summary.unique_transactions_all,
                "unique_transactions_no_adjustment": self.summary.unique_transactions_no_adjustment,
                "unique_items_all": self.summary.unique_items_all,
                "unique_items_no_adjustment": self.summary.unique_items_no_adjustment,
                "adjustment_rows": self.summary.adjustment_rows,
                "duplicate_tx_item_pairs": self.summary.duplicate_tx_item_pairs,
                "null_count": self.summary.null_count,
            },
            "columns": self.summary.columns,
            "preprocessing_notes": [
                "ID transaksi disimpan sebagai string untuk menjaga presisi dan nol di depan.",
                "Terdapat 1 baris 'Adjustment' (Transaction 938, 11/9/2016 19:49); ECLAT mengecualikannya (N=9.464), sedangkan FP-Growth, K-Means, dan AH memakai N=9.465.",
                "Katalog asosiasi menampilkan 93 produk asli tanpa 'Adjustment'.",
                "Terdapat 1.620 pasangan duplikat (Transaction, Item) yang mencerminkan pembelian unit ganda dalam satu transaksi.",
            ],
        }

    def query_rows(
        self,
        view: str = "items",
        q: str = "",
        date_from: str | None = None,
        date_to: str | None = None,
        day_type: str | None = None,
        period_day: str | None = None,
        sort: str = "default",
        page: int = 1,
        page_size: int = 20,
    ) -> dict[str, Any]:
        assert self.df is not None and self.tx_df is not None
        page = max(1, int(page))
        page_size = max(1, min(100, int(page_size)))
        query_lower = q.strip().lower()

        if view == "transactions":
            sub = self.tx_df.copy()
            if date_from:
                sub = sub[sub["date"] >= date_from]
            if date_to:
                sub = sub[sub["date"] <= date_to]
            if day_type in ("weekday", "weekend"):
                sub = sub[sub["weekday_weekend"] == day_type]
            if period_day in ("morning", "afternoon", "evening", "night"):
                sub = sub[sub["period_day"] == period_day]
            if query_lower:
                # Preserve whole basket when matching transaction ID or any product in it (UT-14)
                mask = sub["Transaction"].str.lower().str.contains(query_lower, regex=False) | sub[
                    "items"
                ].apply(lambda lst: any(query_lower in item.lower() for item in lst))
                sub = sub[mask]

            sort_map = {
                "date_desc": ("dt", False),
                "date_asc": ("dt", True),
                "items_desc": ("jumlah_item", False),
                "items_asc": ("jumlah_item", True),
                "id_desc": ("Transaction", False),
                "id_asc": ("Transaction", True),
            }
            if sort in sort_map:
                col, asc = sort_map[sort]
                sub = sub.sort_values(col, ascending=asc, kind="mergesort")

            total = int(len(sub))
            start = (page - 1) * page_size
            chunk = sub.iloc[start : start + page_size]
            rows = [
                {
                    "transaction_id": r.Transaction,
                    "date_time": r.date_time,
                    "date": r.date,
                    "period_day": r.period_day,
                    "weekday_weekend": r.weekday_weekend,
                    "jumlah_item": int(r.jumlah_item),
                    "unique_items": int(r.unique_items),
                    "items": list(r.items),
                    "items_display": r.items_display,
                    "has_adjustment": bool(r.has_adjustment),
                }
                for r in chunk.itertuples()
            ]
        else:
            sub = self.df.copy()
            if date_from:
                sub = sub[sub["date"] >= date_from]
            if date_to:
                sub = sub[sub["date"] <= date_to]
            if day_type in ("weekday", "weekend"):
                sub = sub[sub["weekday_weekend"] == day_type]
            if period_day in ("morning", "afternoon", "evening", "night"):
                sub = sub[sub["period_day"] == period_day]
            if query_lower:
                mask = sub["Transaction"].str.lower().str.contains(
                    query_lower, regex=False
                ) | sub["Item"].str.lower().str.contains(query_lower, regex=False)
                sub = sub[mask]

            sort_map = {
                "date_desc": ("dt", False),
                "date_asc": ("dt", True),
                "item_asc": ("Item", True),
                "item_desc": ("Item", False),
                "id_desc": ("Transaction", False),
                "id_asc": ("Transaction", True),
            }
            if sort in sort_map:
                col, asc = sort_map[sort]
                sub = sub.sort_values(col, ascending=asc, kind="mergesort")

            total = int(len(sub))
            start = (page - 1) * page_size
            chunk = sub.iloc[start : start + page_size]
            rows = [
                {
                    "row_id": r.row_id,
                    "transaction_id": r.Transaction,
                    "item": r.Item,
                    "date_time": r.date_time,
                    "date": r.date,
                    "period_day": r.period_day,
                    "weekday_weekend": r.weekday_weekend,
                    "is_adjustment": bool(r.is_adjustment),
                }
                for r in chunk.itertuples()
            ]

        return {
            "view": view,
            "items": rows,
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, (total + page_size - 1) // page_size),
        }

    def get_transaction(self, transaction_id: str) -> dict[str, Any] | None:
        assert self.tx_df is not None
        tid = str(transaction_id).strip()
        match = self.tx_df[self.tx_df["Transaction"] == tid]
        if match.empty:
            return None
        row = match.iloc[0]
        item_counts: dict[str, int] = {}
        for it in row["items"]:
            item_counts[it] = item_counts.get(it, 0) + 1
        return {
            "transaction_id": str(row["Transaction"]),
            "date_time": str(row["date_time"]),
            "date": str(row["date"]),
            "period_day": str(row["period_day"]),
            "weekday_weekend": str(row["weekday_weekend"]),
            "jumlah_item": int(row["jumlah_item"]),
            "unique_items": int(row["unique_items"]),
            "jam_transaksi": float(row["jam_decimal"]),
            "has_adjustment": bool(row["has_adjustment"]),
            "items": list(row["items"]),
            "item_breakdown": [
                {"item": k, "quantity": v} for k, v in item_counts.items()
            ],
        }
