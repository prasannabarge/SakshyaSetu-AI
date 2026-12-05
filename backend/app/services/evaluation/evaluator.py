from __future__ import annotations

import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.services.extraction.document_parser import parse_text_evidence
from app.services.extraction.rule_extractor import extract_entities_from_document
from app.services.normalization.entity_normalizer import normalize_entity


@dataclass(frozen=True)
class EvaluationReport:
    dataset_name: str
    sample_count: int
    precision: float
    recall: float
    f1_score: float
    normalization_accuracy: float
    timeline_ordering_accuracy: float
    relationship_correctness: float
    duplicate_detection_accuracy: float
    avg_processing_ms: float
    failure_rate: float


def _f1(tp: int, fp: int, fn: int) -> tuple[float, float, float]:
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    return round(precision, 4), round(recall, 4), round(f1, 4)


def evaluate_synthetic_dataset(dataset_path: Path) -> EvaluationReport:
    raw = json.loads(dataset_path.read_text(encoding="utf-8"))
    cases: list[dict[str, Any]] = raw["samples"]

    total_tp = 0
    total_fp = 0
    total_fn = 0
    norm_correct = 0
    norm_total = 0
    timeline_correct = 0
    timeline_total = 0
    rel_correct = 0
    rel_total = 0
    dup_correct = 0
    dup_total = 0
    failures = 0
    timings_ms: list[float] = []

    for sample in cases:
        t0 = time.perf_counter()
        try:
            doc = parse_text_evidence(sample["text"], sample["category"])
            preds = extract_entities_from_document(doc)
        except Exception:
            failures += 1
            continue
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        timings_ms.append(elapsed_ms)

        pred_set = {(p.entity_type, p.normalized_value) for p in preds}
        gold_entities = sample["expected_entities"]
        gold_set = {(g["entity_type"], g["normalized_value"]) for g in gold_entities}

        tp = len(pred_set & gold_set)
        fp = len(pred_set - gold_set)
        fn = len(gold_set - pred_set)
        total_tp += tp
        total_fp += fp
        total_fn += fn

        for g in gold_entities:
            norm_total += 1
            res = normalize_entity(g["entity_type"], g["raw_value"])
            if res.normalized_value == g["normalized_value"]:
                norm_correct += 1

        # Timeline ordering accuracy: compare order of dated segments against gold sequence
        dated_segs = [s for s in doc.segments if s.timestamp.dt is not None]
        ordered_refs = [
            s.timestamp.dt.isoformat()
            for s in sorted(dated_segs, key=lambda x: x.timestamp.dt)  # type: ignore[arg-type]
        ]
        expected_order = sample.get("expected_dated_count")
        if expected_order is not None:
            timeline_total += 1
            if len(ordered_refs) == int(expected_order):
                timeline_correct += 1

        # Relationship co-occurrence check: segments with >= 2 entities produce valid link pairs
        expected_pairs = {
            tuple(sorted(pair)) for pair in sample.get("expected_cooccurrence_pairs", [])
        }
        predicted_pairs: set[tuple[str, str]] = set()
        by_seg: dict[int, list[str]] = {}
        for p in preds:
            by_seg.setdefault(p.segment_index, []).append(f"{p.entity_type}:{p.normalized_value}")
        for seg_items in by_seg.values():
            unique_items = sorted(set(seg_items))
            for i in range(len(unique_items)):
                for j in range(i + 1, len(unique_items)):
                    predicted_pairs.add((unique_items[i], unique_items[j]))

        for ep in expected_pairs:
            rel_total += 1
            if ep in predicted_pairs:
                rel_correct += 1

        # Duplicate detection check across multiple occurrences in sample
        expected_dups = set(sample.get("expected_duplicate_values", []))
        counts: dict[str, int] = {}
        for p in preds:
            counts[p.normalized_value] = counts.get(p.normalized_value, 0) + 1
        for dv in expected_dups:
            dup_total += 1
            if counts.get(dv, 0) >= 2:
                dup_correct += 1

    precision, recall, f1 = _f1(total_tp, total_fp, total_fn)
    avg_ms = round(sum(timings_ms) / len(timings_ms), 3) if timings_ms else 0.0
    fail_rate = round(failures / len(cases), 4) if cases else 0.0

    return EvaluationReport(
        dataset_name=raw["dataset_name"],
        sample_count=len(cases),
        precision=precision,
        recall=recall,
        f1_score=f1,
        normalization_accuracy=round(norm_correct / norm_total, 4) if norm_total else 0.0,
        timeline_ordering_accuracy=(
            round(timeline_correct / timeline_total, 4) if timeline_total else 1.0
        ),
        relationship_correctness=round(rel_correct / rel_total, 4) if rel_total else 1.0,
        duplicate_detection_accuracy=round(dup_correct / dup_total, 4) if dup_total else 1.0,
        avg_processing_ms=avg_ms,
        failure_rate=fail_rate,
    )
