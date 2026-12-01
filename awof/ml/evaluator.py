"""Metric calculation with validity checks and JSON-safe results."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import (
    precision_recall_curve,
    roc_curve,
    accuracy_score,
    brier_score_loss,
    calinski_harabasz_score,
    confusion_matrix,
    davies_bouldin_score,
    f1_score,
    log_loss,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    silhouette_score,
)


def _rounded(value: float | np.floating[Any] | None) -> float | None:
    return None if value is None or not np.isfinite(value) else round(float(value), 6)


def positive_label(labels: list[Any]) -> Any:
    """Pick the business-positive class (e.g. 'Yes'/'Churn'/1), falling back to the last label."""
    return next((item for item in labels if str(item).strip().casefold() in {"yes", "true", "churn", "positive", "1"}), labels[-1] if labels else None)


def _curve_points(xs: Any, ys: Any, limit: int = 60) -> dict[str, list[float]]:
    """Down-sample a curve to at most ``limit`` points so it stays small in JSON."""
    xs, ys = np.asarray(xs, dtype=float), np.asarray(ys, dtype=float)
    if len(xs) > limit:
        index = np.unique(np.linspace(0, len(xs) - 1, limit).round().astype(int))
        xs, ys = xs[index], ys[index]
    return {"x": [round(float(v), 4) for v in xs], "y": [round(float(v), 4) for v in ys]}


def classification_metrics(y_true: Any, predictions: Any, probabilities: Any | None = None) -> tuple[dict[str, Any], list[str]]:
    warnings: list[str] = []
    labels = list(np.unique(y_true))
    positive = positive_label(labels)
    binary = len(labels) == 2
    metrics: dict[str, Any] = {
        "accuracy": _rounded(accuracy_score(y_true, predictions)),
        "precision": _rounded(precision_score(y_true, predictions, average="weighted", zero_division=0)),
        "recall": _rounded(recall_score(y_true, predictions, average="weighted", zero_division=0)),
        "f1": _rounded(f1_score(y_true, predictions, average="weighted", zero_division=0)),
        "confusion_matrix": confusion_matrix(y_true, predictions).tolist(),
        "roc_auc": None,
        "roc_auc_explanation": None,
        "brier_score": None,
        "log_loss": None,
        "positive_class": str(positive) if binary else None,
        "positive_precision": _rounded(precision_score(y_true, predictions, pos_label=positive, zero_division=0)) if binary else None,
        "positive_recall": _rounded(recall_score(y_true, predictions, pos_label=positive, zero_division=0)) if binary else None,
        "positive_f1": _rounded(f1_score(y_true, predictions, pos_label=positive, zero_division=0)) if binary else None,
        "macro_f1": _rounded(f1_score(y_true, predictions, average="macro", zero_division=0)),
        "weighted_f1": _rounded(f1_score(y_true, predictions, average="weighted", zero_division=0)),
    }
    if probabilities is None:
        metrics["roc_auc_explanation"] = "The selected model does not provide probability estimates."
        return metrics, warnings
    try:
        if len(labels) < 2:
            raise ValueError("ROC-AUC requires at least two test classes.")
        if len(labels) == 2:
            positive_index = labels.index(positive)
            positive_probabilities = np.asarray(probabilities)[:, positive_index]
            positive_truth = (np.asarray(y_true) == positive).astype(int)
            metrics["roc_auc"] = _rounded(roc_auc_score(positive_truth, positive_probabilities))
            metrics["brier_score"] = _rounded(brier_score_loss(positive_truth, positive_probabilities))
            metrics["log_loss"] = _rounded(log_loss(positive_truth, positive_probabilities, labels=[0, 1]))
            fpr, tpr, _ = roc_curve(positive_truth, positive_probabilities)
            precision_points, recall_points, _ = precision_recall_curve(positive_truth, positive_probabilities)
            metrics["roc_curve"] = _curve_points(fpr, tpr)
            metrics["pr_curve"] = _curve_points(recall_points[::-1], precision_points[::-1])
        else:
            metrics["roc_auc"] = _rounded(roc_auc_score(y_true, probabilities, multi_class="ovr", average="weighted"))
    except (ValueError, IndexError) as exc:
        metrics["roc_auc_explanation"] = str(exc)
        warnings.append("ROC-AUC was unavailable for this test split.")
    return metrics, warnings


def regression_metrics(y_true: Any, predictions: Any) -> tuple[dict[str, Any], list[str]]:
    warnings: list[str] = []
    mse = mean_squared_error(y_true, predictions)
    metrics: dict[str, Any] = {
        "mae": _rounded(mean_absolute_error(y_true, predictions)),
        "mse": _rounded(mse),
        "rmse": _rounded(np.sqrt(mse)),
        "r2": _rounded(r2_score(y_true, predictions)),
        "mape": None,
    }
    values = np.asarray(y_true, dtype=float)
    if np.any(values == 0):
        warnings.append("MAPE is unavailable because the test target contains zero values.")
    else:
        metrics["mape"] = _rounded(np.mean(np.abs((values - np.asarray(predictions)) / values)) * 100)
    return metrics, warnings


def clustering_metrics(features: Any, labels: Any) -> tuple[dict[str, Any], list[str]]:
    labels_array = np.asarray(labels)
    noise_mask = labels_array == -1
    valid_features = np.asarray(features)[~noise_mask]
    valid_labels = labels_array[~noise_mask]
    unique = np.unique(valid_labels)
    metrics: dict[str, Any] = {
        "cluster_count": int(len(unique)),
        "noise_count": int(noise_mask.sum()),
        "noise_percentage": _rounded(float(noise_mask.mean() * 100) if len(labels_array) else 0.0),
        "silhouette_score": None,
        "davies_bouldin_score": None,
        "calinski_harabasz_score": None,
    }
    warnings: list[str] = []
    if len(unique) < 2 or len(valid_features) <= len(unique):
        warnings.append("Cluster quality metrics require at least two non-noise clusters with sufficient samples.")
        return metrics, warnings
    try:
        metrics["silhouette_score"] = _rounded(silhouette_score(valid_features, valid_labels))
        metrics["davies_bouldin_score"] = _rounded(davies_bouldin_score(valid_features, valid_labels))
        metrics["calinski_harabasz_score"] = _rounded(calinski_harabasz_score(valid_features, valid_labels))
    except ValueError as exc:
        warnings.append(f"Cluster quality metrics were unavailable: {exc}")
    return metrics, warnings
