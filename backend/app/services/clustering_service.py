"""Clustering adapters for K-Means and Agglomerative Hierarchical (Ward)."""

from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd


HHMM_RE = re.compile(r"^(\d{1,2}):(\d{2})$")


def parse_time_to_decimal(raw: Any) -> float:
    """Parse HH:MM (00:00-23:59), ISO/US datetime string, or decimal hour to continuous hour."""
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        raise ValueError("Jam transaksi wajib diisi (format HH:MM, 00:00–23:59).")
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        val = float(raw)
        if np.isnan(val) or np.isinf(val) or val < 0.0 or val >= 24.0:
            raise ValueError("Jam desimal harus berada pada rentang 0 ≤ jam < 24.")
        return val
    text = str(raw).strip()
    m = HHMM_RE.match(text)
    if m:
        hour, minute = int(m.group(1)), int(m.group(2))
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return hour + minute / 60.0
        raise ValueError(f"Jam transaksi tidak valid: {text!r} (gunakan 00:00–23:59).")
    # Try datetime parsing (ISO or MM/DD/YYYY HH:MM)
    dt = _parse_datetime_flexible(text)
    if dt is not None:
        return dt.hour + dt.minute / 60.0
    # Try numeric string
    try:
        val = float(text)
        if 0.0 <= val < 24.0:
            return val
    except ValueError:
        pass
    raise ValueError(f"Format jam tidak dikenali: {text!r} (gunakan HH:MM).")


def _parse_datetime_flexible(text: str) -> datetime | None:
    cleaned = text.strip().replace("Z", "")
    for fmt in (
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%m/%d/%Y %H:%M",
        "%m/%d/%Y %H:%M:%S",
        "%d/%m/%Y %H:%M",
    ):
        try:
            return datetime.strptime(cleaned, fmt)
        except ValueError:
            continue
    return None


def parse_positive_int(raw: Any, field_name: str = "jumlah_item") -> int:
    if raw is None or isinstance(raw, bool):
        raise ValueError(f"{field_name} wajib berupa bilangan bulat ≥ 1.")
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            raise ValueError(f"{field_name} wajib diisi.")
        try:
            fval = float(text)
        except ValueError as exc:
            raise ValueError(f"{field_name} harus berupa angka bulat.") from exc
    elif isinstance(raw, (int, float)):
        fval = float(raw)
    else:
        raise ValueError(f"{field_name} tidak valid.")
    if np.isnan(fval) or np.isinf(fval) or not fval.is_integer():
        raise ValueError(f"{field_name} harus berupa bilangan bulat.")
    ival = int(fval)
    if ival < 1:
        raise ValueError(f"{field_name} minimal 1.")
    return ival


def format_decimal_hour(hour_dec: float) -> str:
    total_min = int(round(hour_dec * 60)) % (24 * 60)
    hh, mm = divmod(total_min, 60)
    return f"{hh:02d}:{mm:02d}"


class KMeansAdapter:
    algorithm = "kmeans"

    def __init__(self, model_dir: Path, config: dict[str, Any]) -> None:
        self.model_dir = model_dir
        self.config = config
        self.status = "unavailable"
        self.reason: str | None = None
        self.scaler = None
        self.model = None
        self.features: list[str] = list(config.get("features", []))
        self.cluster_labels: dict[int, str] = {}
        self.display_labels: dict[int, str] = {}
        self.profiles: list[dict[str, Any]] = []
        self._load()

    def _load(self) -> None:
        if not self.features:
            self.reason = "Daftar fitur K-Means tidak tersedia pada konfigurasi schema."
            return
        scaler_path = self.model_dir / self.config.get("scaler_file", "scaler.joblib")
        model_path = self.model_dir / self.config.get("model_file", "kmeans.joblib")
        if not scaler_path.exists() or not model_path.exists():
            self.reason = "Artefak K-Means (scaler.joblib / kmeans.joblib) tidak ditemukan."
            return
        try:
            scaler = joblib.load(scaler_path)
            model = joblib.load(model_path)
            if not hasattr(scaler, "transform") or not hasattr(model, "predict"):
                self.reason = "Objek K-Means tidak memiliki method transform/predict yang valid."
                return
            self.scaler = scaler
            self.model = model
            self.cluster_labels = {
                int(k): str(v) for k, v in self.config.get("cluster_labels", {}).items()
            }
            self.display_labels = {
                int(k): str(v) for k, v in self.config.get("display_labels", {}).items()
            }
            self.profiles = list(self.config.get("profiles", []))
            self.status = "ready"
        except Exception as exc:
            self.reason = f"Gagal memuat artefak K-Means: {exc}"

    def _vector_to_scaled(self, feature_map: dict[str, float]) -> np.ndarray:
        row = [[float(feature_map[f]) for f in self.features]]
        scaler_cols = getattr(self.scaler, "feature_names_in_", None)
        if scaler_cols is not None:
            df_in = pd.DataFrame(row, columns=[str(c) for c in scaler_cols])
            return np.asarray(self.scaler.transform(df_in), dtype=np.float64)
        return np.asarray(self.scaler.transform(np.asarray(row, dtype=np.float64)), dtype=np.float64)

    def predict_one(self, feature_map: dict[str, float]) -> dict[str, Any]:
        assert self.scaler is not None and self.model is not None
        x_scaled = self._vector_to_scaled(feature_map)
        cid = int(self.model.predict(x_scaled)[0])
        centers = np.asarray(self.model.cluster_centers_, dtype=np.float64)
        dists = np.linalg.norm(centers - x_scaled[0], axis=1)
        label = self.cluster_labels.get(cid, f"Cluster {cid}")
        profile = next((p for p in self.profiles if int(p["cluster_id"]) == cid), None)
        display_label = (
            self.display_labels.get(cid)
            or (profile.get("display_label") if profile else None)
            or label
        )
        return {
            "algorithm": self.algorithm,
            "status": "ready",
            "cluster_id": cid,
            "cluster_label": label,
            "display_label": display_label,
            "characteristics": profile.get("characteristics") if profile else None,
            "business_opportunity": profile.get("business_opportunity") if profile else None,
            "meaning": profile.get("meaning") if profile else None,
            "distance_to_centroid": float(dists[cid]),
            "scaled_features": {
                f: float(x_scaled[0, i]) for i, f in enumerate(self.features)
            },
            "profile_summary": profile,
            "inference_strategy": "kmeans_centroid",
        }


class AgglomerativeAdapter:
    algorithm = "agglomerative"

    def __init__(self, model_dir: Path, config: dict[str, Any]) -> None:
        self.model_dir = model_dir
        self.config = config
        self.status = "unavailable"
        self.reason: str | None = None
        self.scaler = None
        self.reference_x: np.ndarray | None = None
        self.reference_labels: np.ndarray | None = None
        self.features: list[str] = list(config.get("features", []))
        self.cluster_labels: dict[int, str] = {}
        self.display_labels: dict[int, str] = {}
        self.profiles: list[dict[str, Any]] = []
        self._load()

    def _load(self) -> None:
        if not self.features:
            self.reason = "Daftar fitur AH tidak tersedia pada konfigurasi schema."
            return
        scaler_path = self.model_dir / self.config.get("scaler_file", "scaler.joblib")
        ref_path = self.model_dir / self.config.get("reference_file", "agglo_reference.joblib")
        if not scaler_path.exists() or not ref_path.exists():
            self.reason = "Artefak AH (scaler.joblib / agglo_reference.joblib) tidak ditemukan."
            return
        try:
            scaler = joblib.load(scaler_path)
            ref = joblib.load(ref_path)
            if not isinstance(ref, dict):
                self.reason = "Struktur agglo_reference.joblib bukan dictionary."
                return
            for key in ("X_scaled", "labels"):
                if key not in ref:
                    self.reason = f"Key wajib '{key}' tidak ada di agglo_reference.joblib."
                    return
            ref_x = np.asarray(ref["X_scaled"], dtype=np.float64)
            ref_y = np.asarray(ref["labels"], dtype=np.int64)
            if ref_x.ndim != 2 or ref_y.ndim != 1 or ref_x.shape[0] != ref_y.shape[0]:
                self.reason = "Ukuran X_scaled dan labels pada agglo_reference.joblib tidak konsisten."
                return
            if ref_x.shape[1] != len(self.features):
                self.reason = "Jumlah fitur X_scaled tidak cocok dengan schema AH."
                return
            self.scaler = scaler
            self.reference_x = ref_x
            self.reference_labels = ref_y
            # Decision #4: Keep original model IDs "Cluster 0", "Cluster 1", "Cluster 2"
            self.cluster_labels = {
                int(k): str(v) for k, v in self.config.get("cluster_labels", {}).items()
            }
            self.display_labels = {
                int(k): str(v) for k, v in self.config.get("display_labels", {}).items()
            }
            self.profiles = list(self.config.get("profiles", []))
            self.status = "ready"
        except Exception as exc:
            self.reason = f"Gagal memuat artefak AH: {exc}"

    def _vector_to_scaled(self, feature_map: dict[str, float]) -> np.ndarray:
        row = [[float(feature_map[f]) for f in self.features]]
        scaler_cols = getattr(self.scaler, "feature_names_in_", None)
        if scaler_cols is not None:
            df_in = pd.DataFrame(row, columns=[str(c) for c in scaler_cols])
            return np.asarray(self.scaler.transform(df_in), dtype=np.float64)
        return np.asarray(self.scaler.transform(np.asarray(row, dtype=np.float64)), dtype=np.float64)

    def predict_one(self, feature_map: dict[str, float]) -> dict[str, Any]:
        assert self.scaler is not None and self.reference_x is not None and self.reference_labels is not None
        x_scaled = self._vector_to_scaled(feature_map)
        distances = np.linalg.norm(self.reference_x - x_scaled[0], axis=1)
        idx = int(np.argmin(distances))  # deterministic tie-break
        cid = int(self.reference_labels[idx])
        label = self.cluster_labels.get(cid, f"Cluster {cid}")
        profile = next((p for p in self.profiles if int(p["cluster_id"]) == cid), None)
        display_label = (
            self.display_labels.get(cid)
            or (profile.get("display_label") if profile else None)
            or label
        )
        return {
            "algorithm": self.algorithm,
            "status": "ready",
            "cluster_id": cid,
            "cluster_label": label,
            "display_label": display_label,
            "characteristics": profile.get("characteristics") if profile else None,
            "business_opportunity": profile.get("business_opportunity") if profile else None,
            "meaning": profile.get("meaning") if profile else None,
            "nearest_distance": float(distances[idx]),
            "nearest_reference_index": idx,
            "scaled_features": {
                f: float(x_scaled[0, i]) for i, f in enumerate(self.features)
            },
            "profile_summary": profile,
            "inference_strategy": "nearest_neighbor_reference",
        }


class ClusteringService:
    def __init__(
        self,
        adapters: dict[str, KMeansAdapter | AgglomerativeAdapter],
        schema_config: dict[str, Any],
    ) -> None:
        self.adapters = adapters
        self.schema_config = schema_config
        self.train_item_min = int(
            schema_config["clustering"]["features"]["jumlah_item"]["train_min"]
        )
        self.train_item_max = int(
            schema_config["clustering"]["features"]["jumlah_item"]["train_max"]
        )

    def get_schema(self, mode: str = "manual", algorithms: list[str] | None = None) -> dict[str, Any]:
        selected = algorithms or list(self.adapters.keys())
        return {
            "mode": mode,
            "algorithms": selected,
            "features": [
                {
                    "name": "jumlah_item",
                    "label": "Jumlah item dalam transaksi",
                    "type": "integer",
                    "min": 1,
                    "train_min": self.train_item_min,
                    "train_max": self.train_item_max,
                    "warn_above": self.train_item_max,
                    "description": "Total baris/unit produk dalam satu transaksi (bukan hanya jenis unik).",
                },
                {
                    "name": "jam_transaksi",
                    "label": "Jam transaksi (24 jam)",
                    "type": "time_hhmm",
                    "min": "00:00",
                    "max": "23:59",
                    "description": "Dikonversi ke jam desimal kontinu (hour + minute / 60).",
                },
            ],
            "batch_template": {
                "required_columns": ["transaction_id", "product", "quantity", "date_time"],
                "format": "line-item",
                "grouping_key": "transaction_id",
                "notes": [
                    "Satu baris mewakili satu produk dalam transaksi.",
                    "Baris dengan transaction_id yang sama akan digabung (jumlah_item = total quantity).",
                    "date_time yang konflik dalam satu transaction_id akan ditolak saat preview.",
                ],
            },
            "out_of_range_policy": (
                f"Nilai jumlah_item > {self.train_item_max} tetap diproses dengan peringatan "
                f"bahwa transaksi berada di luar rentang data pelatihan ({self.train_item_min}–{self.train_item_max})."
            ),
        }

    def get_profiles(self, algorithms: list[str] | None = None) -> dict[str, Any]:
        selected = algorithms or list(self.adapters.keys())
        payload: dict[str, Any] = {}
        for aid in selected:
            adapter = self.adapters.get(aid)
            if not adapter:
                continue
            meta = self.schema_config["clustering"]["models"].get(aid, {})
            payload[aid] = {
                "id": aid,
                "label": meta.get("display_name", aid),
                "status": adapter.status,
                "reason": adapter.reason,
                "inference_strategy": meta.get("inference_strategy"),
                "metrics": meta.get("metrics", {}),
                "profiles": meta.get("profiles", []),
                "label_correction_note": meta.get("label_correction_note"),
            }
        return {"algorithms": payload}

    def build_feature_warnings(self, jumlah_item: int) -> list[dict[str, str]]:
        warnings: list[dict[str, str]] = []
        if jumlah_item > self.train_item_max:
            warnings.append(
                {
                    "code": "OUT_OF_TRAINING_RANGE",
                    "field": "jumlah_item",
                    "message": (
                        f"jumlah_item={jumlah_item} berada di luar rentang data pelatihan "
                        f"({self.train_item_min}–{self.train_item_max}). Prediksi tetap dihitung "
                        "menggunakan scaler dan model yang tersedia."
                    ),
                }
            )
        return warnings

    def extract_features_from_payload(self, payload: dict[str, Any]) -> tuple[dict[str, float], str, list[dict[str, str]]]:
        mode = str(payload.get("mode", "manual")).strip().lower()
        if mode == "cart":
            items = payload.get("items") or []
            if not isinstance(items, list) or not items:
                raise ValueError("Keranjang tidak boleh kosong pada mode cart.")
            total_qty = 0
            for idx, entry in enumerate(items, start=1):
                if isinstance(entry, dict):
                    qty = parse_positive_int(entry.get("quantity", 1), f"items[{idx}].quantity")
                    prod = str(entry.get("product", "")).strip()
                    if not prod:
                        raise ValueError(f"Nama produk pada baris {idx} tidak boleh kosong.")
                else:
                    qty = 1
                total_qty += qty
            jumlah_item = total_qty
        elif mode == "manual":
            jumlah_item = parse_positive_int(payload.get("jumlah_item"), "jumlah_item")
        else:
            raise ValueError(f"Mode tidak didukung: {mode!r} (gunakan 'manual' atau 'cart').")

        raw_time = payload.get("jam_transaksi")
        if raw_time is None:
            raw_time = payload.get("date_time")
        jam_decimal = parse_time_to_decimal(raw_time)

        warnings = self.build_feature_warnings(jumlah_item)
        return (
            {"jumlah_item": float(jumlah_item), "jam_transaksi": float(jam_decimal)},
            mode,
            warnings,
        )

    def _build_comparison(self, results: dict[str, Any]) -> dict[str, Any] | None:
        """Compare actual cluster characteristics when both K-Means and AH are ready."""
        km = results.get("kmeans")
        ah = results.get("agglomerative")
        if not km or not ah or km.get("status") != "ready" or ah.get("status") != "ready":
            return None
        km_prof = km.get("profile_summary") or {}
        ah_prof = ah.get("profile_summary") or {}
        km_items = float(km_prof.get("mean_jumlah_item") or 0.0)
        ah_items = float(ah_prof.get("mean_jumlah_item") or 0.0)
        km_time = float(km_prof.get("mean_jam_transaksi") or 0.0)
        ah_time = float(ah_prof.get("mean_jam_transaksi") or 0.0)
        km_time_disp = str(km_prof.get("mean_jam_display") or format_decimal_hour(km_time))
        ah_time_disp = str(ah_prof.get("mean_jam_display") or format_decimal_hour(ah_time))
        item_diff = abs(km_items - ah_items)
        time_diff_min = abs(km_time - ah_time) * 60.0

        same_item_profile = item_diff <= 0.5
        same_time_profile = time_diff_min <= 75.0
        km_items_str = f"{km_items:.2f}".replace(".", ",")
        ah_items_str = f"{ah_items:.2f}".replace(".", ",")
        if same_item_profile and same_time_profile:
            alignment = "serupa"
            summary = (
                f"Kedua metode memetakan transaksi Anda ke kelompok dengan profil yang serupa: "
                f"K-Means menempatkannya pada kelompok dengan rata-rata {km_items_str} produk sekitar pukul {km_time_disp}, "
                f"sedangkan Agglomerative Hierarchical pada rata-rata {ah_items_str} produk sekitar pukul {ah_time_disp}."
            )
        elif same_item_profile or same_time_profile:
            alignment = "sebagian_serupa"
            shift_note = (
                f"rata-rata jumlah produknya berdekatan ({km_items_str} vs {ah_items_str} produk), namun pusat jam kelompok bergeser ({km_time_disp} vs {ah_time_disp})"
                if same_item_profile
                else f"pusat jam pembeliannya berdekatan ({km_time_disp} vs {ah_time_disp}), namun rata-rata jumlah produk kelompoknya berbeda ({km_items_str} vs {ah_items_str} produk)"
            )
            summary = (
                f"Hasil kedua metode menunjukkan kesamaan sebagian karena {shift_note}. "
                f"Perbedaan dapat terjadi karena masing-masing algoritma membentuk batas kelompok dengan pendekatan yang berbeda."
            )
        else:
            alignment = "berbeda"
            summary = (
                f"Karakteristik kelompok hasil kedua metode berbeda: kelompok K-Means memiliki rata-rata {km_items_str} produk pukul {km_time_disp}, "
                f"sedangkan kelompok Agglomerative Hierarchical memiliki rata-rata {ah_items_str} produk pukul {ah_time_disp}. "
                f"Perbedaan ini wajar terjadi karena masing-masing algoritma menggunakan pendekatan pengelompokan yang berbeda."
            )

        return {
            "alignment": alignment,
            "same_display_label": km.get("display_label") == ah.get("display_label"),
            "item_mean_diff": round(item_diff, 2),
            "time_mean_diff_minutes": round(time_diff_min, 1),
            "kmeans_summary": {
                "display_label": km.get("display_label"),
                "mean_jumlah_item": round(km_items, 2),
                "mean_jam_display": km_time_disp,
            },
            "agglomerative_summary": {
                "display_label": ah.get("display_label"),
                "mean_jumlah_item": round(ah_items, 2),
                "mean_jam_display": ah_time_disp,
            },
            "summary": summary,
        }

    def predict(self, algorithms: list[str], payload: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, str]]]:
        features, mode, warnings = self.extract_features_from_payload(payload)
        results: dict[str, Any] = {}
        for aid in algorithms:
            adapter = self.adapters.get(aid)
            if not adapter:
                results[aid] = {"algorithm": aid, "status": "unavailable", "reason": "Algoritma tidak dikenal."}
                continue
            if adapter.status != "ready":
                results[aid] = {"algorithm": aid, "status": adapter.status, "reason": adapter.reason}
                continue
            results[aid] = adapter.predict_one(features)

        return (
            {
                "mode": mode,
                "input_features": {
                    "jumlah_item": int(features["jumlah_item"]),
                    "jam_transaksi": float(features["jam_transaksi"]),
                    "jam_display": format_decimal_hour(features["jam_transaksi"]),
                },
                "results": results,
                "comparison": self._build_comparison(results),
            },
            warnings,
        )
