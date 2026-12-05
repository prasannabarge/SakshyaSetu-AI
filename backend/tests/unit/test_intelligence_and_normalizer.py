from __future__ import annotations

from pathlib import Path

from app.services.evaluation.evaluator import evaluate_synthetic_dataset
from app.services.extraction.document_parser import parse_timestamp_string
from app.services.normalization.entity_normalizer import (
    is_likely_upi_handle,
    normalize_entity,
)


def test_phone_and_upi_normalization_and_email_disambiguation() -> None:
    assert normalize_entity("phone", "098765 43210").normalized_value == "+919876543210"
    assert normalize_entity("phone", "+91-98765-43210").normalized_value == "+919876543210"
    assert normalize_entity("upi_id", "Pay.Demo@OKICICI").normalized_value == "pay.demo@okicici"
    assert is_likely_upi_handle("pay.demo@okicici") is True
    assert is_likely_upi_handle("support@bank.com") is False
    assert (
        normalize_entity("url", "HTTPS://Phish.Example.com/login?utm_source=sms").normalized_value
        == "https://phish.example.com/login"
    )
    assert normalize_entity("amount", "Rs. 12,500.5").normalized_value == "INR 12500.50"


def test_timestamp_parser_preserves_unknown_and_flags_ambiguity() -> None:
    missing = parse_timestamp_string("", None)
    assert missing.dt is None
    assert missing.precision == "unknown"

    ambig = parse_timestamp_string("04/05/2026", "10:30")
    assert ambig.dt is not None
    assert ambig.has_ambiguity is True
    assert ambig.ambiguity_note is not None


def test_synthetic_evaluation_framework_produces_measurable_metrics() -> None:
    dataset_path = Path(__file__).resolve().parent.parent / "synthetic_eval_dataset.json"
    report = evaluate_synthetic_dataset(dataset_path)
    assert report.sample_count == 5
    assert report.failure_rate == 0.0
    assert report.precision >= 0.85
    assert report.recall >= 0.90
    assert report.normalization_accuracy == 1.0
    assert report.timeline_ordering_accuracy == 1.0
    assert report.relationship_correctness == 1.0
