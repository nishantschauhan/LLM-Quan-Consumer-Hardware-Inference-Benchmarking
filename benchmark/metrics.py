"""Inference metrics: throughput, time-to-first-token, and a perplexity accuracy proxy."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from pathlib import Path

import torch
from transformers import PreTrainedModel, PreTrainedTokenizerBase, TextIteratorStreamer

FALLBACK_TEXT_PATH = Path(__file__).parent / "data" / "wikitext2_sample.txt"

DEFAULT_PROMPT = (
    "The history of artificial intelligence began in antiquity, with myths, stories "
    "and rumors of artificial beings endowed with intelligence or consciousness by "
    "master craftsmen. Modern research into the field started with the question of "
    "whether machines could think."
)


@dataclass
class GenerationMetrics:
    time_to_first_token_s: float
    throughput_tokens_per_s: float
    total_generation_time_s: float
    output_tokens: int


def measure_generation(
    model: PreTrainedModel,
    tokenizer: PreTrainedTokenizerBase,
    device: str,
    prompt: str = DEFAULT_PROMPT,
    max_new_tokens: int = 128,
) -> GenerationMetrics:
    """Runs one generation pass, timing first-token latency and steady-state throughput."""
    inputs = tokenizer(prompt, return_tensors="pt").to(device)
    streamer = TextIteratorStreamer(tokenizer, skip_prompt=True, skip_special_tokens=True)

    generation_kwargs = dict(
        **inputs,
        max_new_tokens=max_new_tokens,
        do_sample=False,
        streamer=streamer,
        pad_token_id=tokenizer.pad_token_id or tokenizer.eos_token_id,
    )

    start = time.perf_counter()
    thread = threading.Thread(target=model.generate, kwargs=generation_kwargs)
    thread.start()

    first_token_time: float | None = None
    token_count = 0
    for _ in streamer:
        now = time.perf_counter()
        if first_token_time is None:
            first_token_time = now
        token_count += 1
    thread.join()
    end = time.perf_counter()

    if first_token_time is None:
        # Model produced no tokens (e.g. immediately hit EOS) - avoid div-by-zero downstream.
        first_token_time = end

    total_time = end - start
    ttft = first_token_time - start
    steady_state_time = max(end - first_token_time, 1e-6)
    steady_state_tokens = max(token_count - 1, 0)
    throughput = steady_state_tokens / steady_state_time if steady_state_tokens > 0 else token_count / max(total_time, 1e-6)

    return GenerationMetrics(
        time_to_first_token_s=round(ttft, 4),
        throughput_tokens_per_s=round(throughput, 2),
        total_generation_time_s=round(total_time, 4),
        output_tokens=token_count,
    )


def _load_wikitext2_text(num_chars: int) -> str:
    """Best-effort fetch of WikiText-2 raw text; falls back to a bundled offline sample."""
    try:
        from datasets import load_dataset

        ds = load_dataset("wikitext", "wikitext-2-raw-v1", split="test")
        text = "\n\n".join(row["text"] for row in ds if row["text"].strip())
        if len(text) >= num_chars:
            return text[:num_chars]
    except Exception:
        pass

    if FALLBACK_TEXT_PATH.exists():
        return FALLBACK_TEXT_PATH.read_text(encoding="utf-8")[:num_chars]

    return DEFAULT_PROMPT * 20


@torch.no_grad()
def compute_perplexity(
    model: PreTrainedModel,
    tokenizer: PreTrainedTokenizerBase,
    device: str,
    num_chars: int = 20000,
    stride: int = 512,
    max_length: int | None = None,
) -> float:
    """Sliding-window perplexity on a WikiText-2 subset, following HF's standard recipe.

    Used as an accuracy proxy: lower is better, and it is comparable across
    quantization levels of the *same* base model (not across different model families).
    """
    text = _load_wikitext2_text(num_chars)
    encodings = tokenizer(text, return_tensors="pt")

    ctx_len = max_length or getattr(model.config, "max_position_embeddings", 1024)
    ctx_len = min(ctx_len, 1024)  # cap for reasonable benchmark runtime

    seq_len = encodings.input_ids.size(1)
    nlls = []
    total_valid_tokens = 0
    prev_end = 0

    for begin in range(0, seq_len, stride):
        end = min(begin + ctx_len, seq_len)
        trg_len = end - prev_end
        if trg_len <= 0:
            break

        input_ids = encodings.input_ids[:, begin:end].to(device)
        target_ids = input_ids.clone()
        target_ids[:, :-trg_len] = -100

        outputs = model(input_ids, labels=target_ids)
        # loss is averaged over valid (non -100) targets in this window
        num_valid = (target_ids != -100).sum().item()
        nlls.append(outputs.loss.float() * num_valid)
        total_valid_tokens += num_valid

        prev_end = end
        if end == seq_len:
            break

    total_nll = torch.stack(nlls).sum()
    ppl = torch.exp(total_nll / max(total_valid_tokens, 1))
    return round(float(ppl), 4)
