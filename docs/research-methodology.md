# Research Methodology & Evaluation Framework

## 1. Scientific Objectives

SakshyaSetu treats cyber fraud evidence organization as a **traceable information-extraction and correlation problem** rather than an opaque binary classification task. Every system output must satisfy three criteria:

1. **Provenance Grounding**: Every extracted entity, timeline entry, and graph edge links to a specific `evidence_id`, `source_reference` (line, row, or page), and `source_snippet`.
2. **Uncertainty Preservation**: Missing timestamps remain `unknown` (`NULL`), ambiguous dates (`DD/MM` vs `MM/DD`) emit explicit ambiguity flags, and uncertain entity matches stay flagged as `candidate_duplicate` for manual verification rather than being silently merged.
3. **Honest Confidence Representation**: Rule-based format checks (`valid_format`, `ambiguous`, `unverified_format`) are separated from uncalibrated LLM confidence labels (`high`, `medium`, `low`) and human verification states (`pending`, `verified`, `needs_review`, `rejected`).

## 2. Deterministic vs. AI-Assisted Pipelines

- **Deterministic Baseline (`rule_extractor.py` + `entity_normalizer.py`)**:
  - Parses WhatsApp exports, SMS/text logs, CSV statements, and PDF text layers.
  - Disambiguates email addresses vs. UPI VPAs using known PSP suffixes and TLD filtering.
  - Prevents phone-number false positives inside UTR/transaction references by enforcing alphanumeric boundary lookarounds and span reservation.
- **Optional Structured AI (`gemini_extractor.py`)**:
  - Invoked only when explicitly opted-in at the case level (`ai_processing_enabled = true`) and requested by the investigator.
  - Enforces strict Pydantic validation against the Gemini `response_schema`, followed by deterministic normalization before storage.

## 3. Reproducible Evaluation Harness

Run the evaluation benchmark against synthetic annotated ground truth (`backend/tests/synthetic_eval_dataset.json`, 100% fictional RFC 2606 / 90000-series synthetic data):

```powershell
backend\.venv\Scripts\python.exe scripts\run_evaluation.py
```

### Measured Baseline Results (`sakshyasetu_synthetic_cyber_fraud_v1`)

| Metric | Measured Value | Notes |
| :--- | :--- | :--- |
| Samples Evaluated | `5` | WhatsApp chats, SMS alerts, email text, undated receipt |
| Precision | `1.0000` | Zero false positives across 5 synthetic cases |
| Recall | `0.9630` | Missed 1 header-prefixed sender (`From: Billing Portal`) |
| F1 Score | `0.9811` | Harmonic mean of precision and recall |
| Normalization Accuracy | `1.0000` | Phone E.164, INR/USD amounts, URLs, masked accounts |
| Timeline Ordering Accuracy | `1.0000` | Correct separation of dated vs. undated records |
| Relationship Correctness | `1.0000` | Segment-grounded co-occurrence pairs |
| Duplicate Detection Accuracy | `1.0000` | Cross-format phone & repeated UPI detection |
| Average Processing Time | `2.284 ms` | Deterministic parser + extractor runtime per sample |
| Failure Rate | `0.0000` | Zero unhandled exceptions |

### Key Analytical Finding

In sample `SYNTH-003`, the deterministic parser captured all financial and contact identifiers (`USD 450.00`, account number, IFSC, email, phone), while missing the multi-colon email header name (`From: Billing Portal`). This illustrates why optional, human-verified LLM structured extraction adds recall value on unstructured header formats while deterministic validation protects precision.
