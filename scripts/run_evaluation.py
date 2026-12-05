from __future__ import annotations

import json
import sys
from dataclasses import asdict
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"


def main() -> None:
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))

    from app.services.evaluation.evaluator import evaluate_synthetic_dataset

    dataset = BACKEND_DIR / "tests" / "synthetic_eval_dataset.json"
    report = evaluate_synthetic_dataset(dataset)
    print(json.dumps(asdict(report), indent=2))


if __name__ == "__main__":
    main()
