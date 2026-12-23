"""Model analytics and provenance summary service."""

from __future__ import annotations

from typing import Any

from app.services.association_service import AssociationService
from app.services.clustering_service import ClusteringService


class AnalyticsService:
    def __init__(
        self,
        schema_config: dict[str, Any],
        clustering_service: ClusteringService,
        association_service: AssociationService,
    ) -> None:
        self.schema_config = schema_config
        self.clustering_service = clustering_service
        self.association_service = association_service

    def get_models_overview(self, category: str | None = None) -> dict[str, Any]:
        clustering_block = {
            "models": {
                aid: {
                    **m,
                    "k_evaluation": self.schema_config["clustering"]["models"].get(aid, {}).get("k_evaluation", []),
                    "linkage_comparison": self.schema_config["clustering"]["models"].get(aid, {}).get("linkage_comparison", []),
                    "dendrogram_cuts": self.schema_config["clustering"]["models"].get(aid, {}).get("dendrogram_cuts", []),
                }
                for aid, m in self.clustering_service.get_profiles()["algorithms"].items()
            },
            "crosstab_km_vs_ah": self.schema_config["clustering"].get("crosstab_km_vs_ah", {}),
            "shared_preprocessing": self.schema_config["clustering"].get("shared_preprocessing", {}),
            "verification_notes": self.schema_config["clustering"].get("verification_notes", []),
        }
        association_block = {
            "models": {
                aid: {
                    **m,
                    "execution_time_seconds": self.schema_config["association"]["methods"].get(aid, {}).get("execution_time_seconds"),
                }
                for aid, m in self.association_service.get_config()["methods"].items()
            },
            "comparison": self.schema_config["association"].get("comparison", {}),
            "min_support_experiment": self.schema_config["association"].get(
                "min_support_experiment", []
            ),
            "verification_notes": self.schema_config["association"].get("verification_notes", []),
        }
        if category == "clustering":
            return {"clustering": clustering_block}
        if category == "association":
            return {"association": association_block}
        return {
            "clustering": clustering_block,
            "association": association_block,
            "unverified_items": self.schema_config.get("unverified_items", []),
            "approved_decisions": self.schema_config.get("approved_decisions", []),
        }
