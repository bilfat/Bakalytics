"""Historical analytics dashboard service."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from app.services.dataset_repo import DatasetRepository


class DashboardService:
    def __init__(self, repo: DatasetRepository) -> None:
        self.repo = repo
        self._cached_build = lru_cache(maxsize=32)(self._compute_dashboard)

    def build_dashboard(
        self,
        date_from: str | None = None,
        date_to: str | None = None,
        day_type: str | None = None,
    ) -> dict[str, Any]:
        return self._cached_build(date_from or "", date_to or "", day_type or "")

    def _compute_dashboard(
        self,
        date_from: str,
        date_to: str,
        day_type: str,
    ) -> dict[str, Any]:
        assert self.repo.df is not None and self.repo.tx_df is not None
        assert self.repo.summary is not None

        df = self.repo.df.copy()
        tx = self.repo.tx_df.copy()

        # Exclude Adjustment from product-sales KPIs/charts while reporting raw context
        if date_from:
            df = df[df["date"] >= date_from]
            tx = tx[tx["date"] >= date_from]
        if date_to:
            df = df[df["date"] <= date_to]
            tx = tx[tx["date"] <= date_to]
        if day_type in ("weekday", "weekend"):
            df = df[df["weekday_weekend"] == day_type]
            tx = tx[tx["weekday_weekend"] == day_type]

        sales_df = df[~df["is_adjustment"]]
        total_tx = int(tx["Transaction"].nunique())
        total_rows = int(len(sales_df))
        unique_products = int(sales_df["Item"].nunique())
        avg_items = float(tx["jumlah_item"].mean()) if total_tx > 0 else 0.0
        weekend_share = (
            float((tx["weekday_weekend"] == "weekend").mean()) if total_tx > 0 else 0.0
        )

        # Daily trend
        daily_group = (
            tx.groupby("date", as_index=False)
            .agg(transactions=("Transaction", "nunique"), items=("jumlah_item", "sum"))
            .sort_values("date")
        )
        daily_trend = [
            {
                "date": r.date,
                "transactions": int(r.transactions),
                "items": int(r.items),
            }
            for r in daily_group.itertuples()
        ]

        # By hour
        hour_group = (
            tx.groupby("hour", as_index=False)
            .agg(transactions=("Transaction", "nunique"), items=("jumlah_item", "sum"))
            .sort_values("hour")
        )
        by_hour = [
            {
                "hour": int(r.hour),
                "label": f"{int(r.hour):02d}:00",
                "transactions": int(r.transactions),
                "items": int(r.items),
            }
            for r in hour_group.itertuples()
        ]

        # By period day (ordered)
        period_order = ["morning", "afternoon", "evening", "night"]
        period_counts = tx.groupby("period_day")["Transaction"].nunique().to_dict()
        by_period = [
            {"period": p, "transactions": int(period_counts.get(p, 0))}
            for p in period_order
            if int(period_counts.get(p, 0)) > 0
        ]

        # Top products
        prod_counts = (
            sales_df.groupby("Item", as_index=False)
            .agg(
                row_count=("Item", "size"),
                transaction_count=("Transaction", "nunique"),
            )
            .sort_values(["row_count", "Item"], ascending=[False, True])
            .head(10)
        )
        top_products = [
            {
                "item": r.Item,
                "count": int(r.row_count),
                "transactions": int(r.transaction_count),
                "share_of_transactions": (
                    float(r.transaction_count / total_tx) if total_tx > 0 else 0.0
                ),
            }
            for r in prod_counts.itertuples()
        ]

        # Day type breakdown
        day_counts = tx.groupby("weekday_weekend")["Transaction"].nunique().to_dict()
        day_breakdown = [
            {
                "day_type": k,
                "transactions": int(day_counts.get(k, 0)),
                "share": float(day_counts.get(k, 0) / total_tx) if total_tx > 0 else 0.0,
            }
            for k in ("weekday", "weekend")
        ]

        # Insights grounded in filtered data
        insights: list[dict[str, str]] = []
        if top_products:
            top = top_products[0]
            insights.append(
                {
                    "title": "Produk paling dominan",
                    "body": (
                        f"{top['item']} muncul pada {top['transactions']:,} transaksi "
                        f"({top['share_of_transactions'] * 100:.1f}% dari transaksi terfilter)."
                    ).replace(",", "."),
                }
            )
        if by_hour:
            peak = max(by_hour, key=lambda h: h["transactions"])
            insights.append(
                {
                    "title": "Jam tersibuk",
                    "body": (
                        f"Puncak aktivitas berada pada pukul {peak['label']} "
                        f"dengan {peak['transactions']:,} transaksi."
                    ).replace(",", "."),
                }
            )
        if total_tx > 0:
            insights.append(
                {
                    "title": "Ukuran keranjang & akhir pekan",
                    "body": (
                        f"Rata-rata {avg_items:.2f} item per transaksi, "
                        f"dengan {weekend_share * 100:.1f}% transaksi terjadi di akhir pekan."
                    ).replace(".", ","),
                }
            )

        return {
            "source": {
                "name": "The Bread Basket",
                "period_start": self.repo.summary.date_min,
                "period_end": self.repo.summary.date_max,
            },
            "filters": {
                "from": date_from or self.repo.summary.date_min,
                "to": date_to or self.repo.summary.date_max,
                "day_type": day_type or "all",
            },
            "kpis": {
                "total_transactions": total_tx,
                "total_items_sold": total_rows,
                "unique_products": unique_products,
                "avg_items_per_transaction": avg_items,
                "weekend_share": weekend_share,
            },
            "daily_trend": daily_trend,
            "by_hour": by_hour,
            "by_period": by_period,
            "top_products": top_products,
            "day_breakdown": day_breakdown,
            "insights": insights,
        }
