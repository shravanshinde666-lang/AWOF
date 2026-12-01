"""Bounded, deterministic cross-validation for supervised model pipelines."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import f1_score, make_scorer
from sklearn.model_selection import KFold, StratifiedKFold, cross_val_score, cross_validate

from .evaluator import positive_label


def evaluate_cross_validation(pipeline: Any, features: Any, target: Any, problem_type: str) -> tuple[dict[str, Any], list[str]]:
    warnings: list[str] = []
    sample_count = len(features)
    if problem_type == "classification":
        counts = target.value_counts(dropna=False)
        folds = min(5, int(counts.min()) if len(counts) else 0)
        scorer = "f1_weighted"
        splitter = StratifiedKFold(n_splits=folds, shuffle=True, random_state=42) if folds >= 2 else None
    else:
        folds = min(5, sample_count)
        scorer = "neg_root_mean_squared_error"
        splitter = KFold(n_splits=folds, shuffle=True, random_state=42) if folds >= 2 else None
    if splitter is None:
        return {"applicable": False, "folds": 0, "metric": scorer, "mean": None, "scores": []}, ["Cross-validation requires at least two viable folds."]
    try:
        scores = cross_val_score(pipeline, features, target, cv=splitter, scoring=scorer, n_jobs=1)
        if problem_type == "regression":
            scores = -scores
        rounded_scores = [round(float(value), 6) for value in scores]
        result = {"applicable": True, "folds": folds, "metric": "f1_weighted" if problem_type == "classification" else "rmse", "mean": round(float(np.mean(scores)), 6), "scores": rounded_scores}
        labels = sorted(target.dropna().unique().tolist(), key=str) if problem_type == "classification" else []
        if len(labels) == 2:
            # Positive-class F1 across folds: used to SELECT the best model without touching the test set.
            positive = positive_label(labels)
            positive_scores = cross_validate(pipeline, features, target, cv=splitter, n_jobs=1,
                                             scoring={"f1": make_scorer(f1_score, pos_label=positive, zero_division=0)})["test_f1"]
            result.update({"positive_class": str(positive), "positive_f1_mean": round(float(np.mean(positive_scores)), 6),
                           "positive_f1_scores": [round(float(value), 6) for value in positive_scores]})
        return result, warnings
    except (ValueError, TypeError) as exc:
        warnings.append(f"Cross-validation was unavailable: {exc}")
        return {"applicable": False, "folds": folds, "metric": scorer, "mean": None, "scores": []}, warnings
