"""Central registry loading dataset, schema config, and all 4 model adapters once."""

from __future__ import annotations

import json
from typing import Any

from app.config import Settings
from app.services.analytics_service import AnalyticsService
from app.services.association_service import AssociationMethodAdapter, AssociationService
from app.services.batch_service import BatchService
from app.services.clustering_service import (
    AgglomerativeAdapter,
    ClusteringService,
    KMeansAdapter,
)
from app.services.dashboard_service import DashboardService
from app.services.dataset_repo import DatasetRepository


class AppRegistry:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.schema_config = self._load_schema_config()
        self.dataset_repo = DatasetRepository(settings.dataset_path)
        self.dashboard_service = DashboardService(self.dataset_repo)

        # Clustering adapters
        km_cfg = self.schema_config.get("clustering", {}).get("models", {}).get("kmeans", {})
        ah_cfg = self.schema_config.get("clustering", {}).get("models", {}).get("agglomerative", {})
        self.km_adapter = KMeansAdapter(
            settings.model_root / km_cfg.get("dir", "kmeans_models"),
            km_cfg,
        )
        self.ah_adapter = AgglomerativeAdapter(
            settings.model_root / ah_cfg.get("dir", "agglomerative_models"),
            ah_cfg,
        )
        self.clustering_service = ClusteringService(
            adapters={"kmeans": self.km_adapter, "agglomerative": self.ah_adapter},
            schema_config=self.schema_config,
        )

        # Association adapters
        assoc_models_cfg = self.schema_config.get("association", {}).get("methods", {})
        eclat_cfg = assoc_models_cfg.get("eclat", {})
        fp_cfg = assoc_models_cfg.get("fpgrowth", {})
        self.eclat_adapter = AssociationMethodAdapter(
            algorithm="eclat",
            itemsets_path=settings.model_root / eclat_cfg.get("dir", "eclat") / eclat_cfg.get("itemsets_file", "eclat_frequent_itemsets.csv"),
            rules_path=settings.model_root / eclat_cfg.get("dir", "eclat") / eclat_cfg.get("rules_file", "eclat_rules.csv"),
            is_frozenset=False,
            total_transactions=int(eclat_cfg.get("total_transactions", 9464)),
        )
        self.fp_adapter = AssociationMethodAdapter(
            algorithm="fpgrowth",
            itemsets_path=settings.model_root / fp_cfg.get("dir", "fpgrowth") / fp_cfg.get("itemsets_file", "fpgrowth_frequent_itemsets.csv"),
            rules_path=settings.model_root / fp_cfg.get("dir", "fpgrowth") / fp_cfg.get("rules_file", "fpgrowth_rules.csv"),
            is_frozenset=True,
            total_transactions=int(fp_cfg.get("total_transactions", 9465)),
        )
        self.association_service = AssociationService(
            adapters={"eclat": self.eclat_adapter, "fpgrowth": self.fp_adapter},
            schema_config=self.schema_config,
            real_items=self.dataset_repo.real_items,
        )

        self.batch_service = BatchService(
            dataset_repo=self.dataset_repo,
            clustering_service=self.clustering_service,
            association_service=self.association_service,
            max_bytes=settings.max_upload_bytes,
            max_rows=settings.max_upload_rows,
        )
        self.analytics_service = AnalyticsService(
            schema_config=self.schema_config,
            clustering_service=self.clustering_service,
            association_service=self.association_service,
        )

    def _load_schema_config(self) -> dict[str, Any]:
        if not self.settings.schema_config_path.exists():
            return {
                "clustering": {
                    "features": {"jumlah_item": {"train_min": 1, "train_max": 11}},
                    "models": {},
                },
                "association": {"methods": {}},
            }
        with self.settings.schema_config_path.open("r", encoding="utf-8") as f:
            return json.load(f)

    def health_payload(self) -> dict[str, Any]:
        def _cap(status: str, reason: str | None) -> dict[str, Any]:
            return {"status": status, "reason": reason}

        algorithms: list[dict[str, Any]] = []
        for aid, ad in (
            ("kmeans", self.km_adapter),
            ("agglomerative", self.ah_adapter),
        ):
            caps = {
                "manual": _cap(ad.status, ad.reason),
                "cart": _cap(ad.status, ad.reason),
                "batch": _cap(ad.status, ad.reason),
                "profiles": _cap("ready" if ad.profiles else "unavailable", None if ad.profiles else "Profil belum tersedia."),
            }
            alg_status = "ready" if all(c["status"] == "ready" for c in caps.values()) else (
                "degraded" if any(c["status"] == "ready" for c in caps.values()) else "unavailable"
            )
            algorithms.append({"id": aid, "status": alg_status, "capabilities": caps})

        for aid, ad in (("eclat", self.eclat_adapter), ("fpgrowth", self.fp_adapter)):
            caps = {
                "patterns": _cap(ad.status, ad.reason),
                "single": _cap(ad.status, ad.reason),
                "batch": _cap(ad.status if self.dataset_repo.is_ready else "degraded", ad.reason if ad.status != "ready" else (None if self.dataset_repo.is_ready else "Dataset validasi 93 produk belum tersedia.")),
                "bundles": _cap(ad.status, ad.reason),
            }
            alg_status = "ready" if all(c["status"] == "ready" for c in caps.values()) else (
                "degraded" if any(c["status"] == "ready" for c in caps.values()) else "unavailable"
            )
            algorithms.append({"id": aid, "status": alg_status, "capabilities": caps})

        all_ready = self.dataset_repo.is_ready and all(a["status"] == "ready" for a in algorithms)
        return {
            "service": self.settings.service_name,
            "status": "ready" if all_ready else "degraded",
            "dataset": {
                "status": self.dataset_repo.status,
                "reason": self.dataset_repo.reason,
                "rows": self.dataset_repo.summary.rows if self.dataset_repo.summary else 0,
            },
            "algorithms": algorithms,
        }
