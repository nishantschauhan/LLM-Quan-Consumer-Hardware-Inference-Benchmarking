"""Benchmark matrix definition - the only file most users need to edit.

Add/remove HuggingFace model IDs and quantization configs here; runner.py will
run every (model, quantization) pair in sequence and append each result to
results.json. Nothing about the model list is hardcoded downstream - the
dashboard reads whatever ends up in results.json.
"""

from __future__ import annotations

from dataclasses import dataclass

import torch


@dataclass(frozen=True)
class QuantConfig:
    name: str  # human-readable label used in results.json, e.g. "4-bit"
    load_kwargs: dict  # kwargs merged into AutoModelForCausalLM.from_pretrained(...)


def _bnb_config(load_in_4bit: bool = False, load_in_8bit: bool = False):
    from transformers import BitsAndBytesConfig

    return BitsAndBytesConfig(
        load_in_4bit=load_in_4bit,
        load_in_8bit=load_in_8bit,
        bnb_4bit_compute_dtype=torch.float16,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
    )


# ---------------------------------------------------------------------------
# Models under test. Keep this list small on constrained hardware - the runner
# tests every model x quant combination, so N models x M configs = N*M runs.
# ---------------------------------------------------------------------------
MODEL_IDS: list[str] = [
    "Qwen/Qwen2.5-0.5B-Instruct",
    "TinyLlama/TinyLlama-1.1B-Chat-v1.0",
    "microsoft/Phi-3-mini-4k-instruct",
]

# ---------------------------------------------------------------------------
# Quantization configurations under test.
# ---------------------------------------------------------------------------
QUANT_CONFIGS: list[QuantConfig] = [
    QuantConfig(
        name="FP16",
        load_kwargs={"torch_dtype": torch.float16},
    ),
    QuantConfig(
        name="8-bit",
        load_kwargs={"quantization_config": _bnb_config(load_in_8bit=True)},
    ),
    QuantConfig(
        name="4-bit",
        load_kwargs={"quantization_config": _bnb_config(load_in_4bit=True)},
    ),
]

# ---------------------------------------------------------------------------
# Run parameters
# ---------------------------------------------------------------------------
MAX_NEW_TOKENS = 128
PERPLEXITY_CHARS = 20000  # size of the WikiText-2 subset used for the accuracy proxy
RESULTS_PATH = "results.json"
