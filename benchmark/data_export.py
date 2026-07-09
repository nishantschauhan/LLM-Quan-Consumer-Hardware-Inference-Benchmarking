"""Structured, atomic results.json read/write - the single contract the dashboard consumes."""

from __future__ import annotations

import json
import os
import re
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .hardware import HardwareInfo

DEFAULT_RESULTS_PATH = Path(__file__).resolve().parent.parent / "results.json"

# Known model family prefixes, checked case-insensitively against the HF model id.
_FAMILY_PATTERNS = [
    ("Llama", r"llama"),
    ("Qwen", r"qwen"),
    ("Mistral", r"mistral"),
    ("Mixtral", r"mixtral"),
    ("Phi", r"\bphi"),
    ("Gemma", r"gemma"),
    ("DeepSeek", r"deepseek"),
    ("Falcon", r"falcon"),
    ("StableLM", r"stablelm"),
    ("GPT-2", r"gpt2"),
    ("TinyLlama", r"tinyllama"),
]


def infer_model_family(model_id: str) -> str:
    for family, pattern in _FAMILY_PATTERNS:
        if re.search(pattern, model_id, re.IGNORECASE):
            return family
    # fall back to the org/namespace segment, e.g. "org/some-model" -> "Org"
    org = model_id.split("/")[0] if "/" in model_id else model_id
    return org.replace("-", " ").title()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_run_record(
    model_id: str,
    quantization: str,
    status: str,
    metrics: dict[str, Any] | None = None,
    vram_timeseries: list[dict] | None = None,
    error: str | None = None,
) -> dict[str, Any]:
    return {
        "run_id": str(uuid.uuid4()),
        "timestamp": _now_iso(),
        "model_id": model_id,
        "model_family": infer_model_family(model_id),
        "quantization": quantization,
        "status": status,  # "success" | "error"
        "error": error,
        "metrics": metrics or {},
        "vram_timeseries": vram_timeseries or [],
    }


def _load_existing(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"generated_at": None, "hardware": None, "runs": []}
    try:
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
        data.setdefault("runs", [])
        return data
    except (json.JSONDecodeError, OSError):
        # Corrupt or partially written file - back it up rather than losing prior runs.
        backup_path = path.with_suffix(f".corrupt-{int(datetime.now().timestamp())}.json")
        path.rename(backup_path)
        return {"generated_at": None, "hardware": None, "runs": []}


def _atomic_write(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(dir=str(path.parent), prefix=".results_tmp_")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
        os.replace(tmp_path, path)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def append_run(
    run_record: dict[str, Any],
    hardware: HardwareInfo,
    path: Path = DEFAULT_RESULTS_PATH,
) -> None:
    """Appends one run to results.json, updating hardware metadata + timestamp atomically.

    Safe to call after every single benchmark run so partial progress survives a crash.
    """
    data = _load_existing(path)
    data["hardware"] = hardware.to_dict()
    data["generated_at"] = _now_iso()
    data["runs"].append(run_record)
    _atomic_write(path, data)
