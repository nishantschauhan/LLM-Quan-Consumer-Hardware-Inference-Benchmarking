#!/usr/bin/env python
"""Dynamic matrix benchmark runner.

Runs every (model, quantization) pair from config.py sequentially, capturing
throughput, time-to-first-token, peak VRAM, and a WikiText-2 perplexity proxy
for each. Every run - success or failure - is appended to results.json
immediately, so a crash partway through a long matrix never loses prior runs.

Usage:
    python -m benchmark.runner
    python -m benchmark.runner --results-path custom_results.json --max-new-tokens 64
"""

from __future__ import annotations

import argparse
import gc
import sys
import time
import traceback
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

from . import config
from .data_export import append_run, new_run_record
from .hardware import get_hardware_info
from .metrics import compute_perplexity, measure_generation
from .telemetry import TelemetrySession

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

if DEVICE == "cuda":
    try:
        # Some recent torch builds JIT-compile a few CUDA ops (e.g. RoPE's bmm) via
        # Triton on first use, which needs a C compiler + Python.h on PATH. On a bare
        # GPU box without a dev toolchain that JIT fails and crashes generation, so
        # fall back to torch's standard eager CUDA kernels instead - same numerics.
        import torch._native.registry as _native_registry

        _native_registry.deregister_op_overrides(disable_dispatch_keys="CUDA")
    except Exception:
        pass


def _cleanup() -> None:
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
        torch.cuda.synchronize()


def run_one(model_id: str, quant: config.QuantConfig, args: argparse.Namespace) -> dict:
    """Loads one model under one quant config, benchmarks it, and always returns a run record."""
    print(f"\n{'=' * 70}\n>> {model_id}  [{quant.name}]\n{'=' * 70}")

    telemetry = TelemetrySession(interval_seconds=0.05)
    load_start = time.perf_counter()

    try:
        with telemetry:
            telemetry.set_phase("loading")
            tokenizer = AutoTokenizer.from_pretrained(model_id)
            if tokenizer.pad_token is None:
                tokenizer.pad_token = tokenizer.eos_token

            model_kwargs = dict(quant.load_kwargs)
            if DEVICE == "cuda" and "quantization_config" not in model_kwargs:
                model_kwargs.setdefault("torch_dtype", torch.float16)

            model = AutoModelForCausalLM.from_pretrained(
                model_id,
                device_map="auto" if DEVICE == "cuda" else None,
                **model_kwargs,
            )
            if DEVICE != "cuda":
                model = model.to(DEVICE)
            model.eval()

            load_time_s = time.perf_counter() - load_start

            telemetry.set_phase("inference")
            gen_metrics = measure_generation(
                model, tokenizer, DEVICE, max_new_tokens=args.max_new_tokens
            )
            perplexity = compute_perplexity(
                model, tokenizer, DEVICE, num_chars=args.perplexity_chars
            )

        metrics = {
            "load_time_s": round(load_time_s, 4),
            "time_to_first_token_s": gen_metrics.time_to_first_token_s,
            "throughput_tokens_per_s": gen_metrics.throughput_tokens_per_s,
            "total_generation_time_s": gen_metrics.total_generation_time_s,
            "output_tokens": gen_metrics.output_tokens,
            "perplexity": perplexity,
            "peak_vram_mb": round(telemetry.peak_vram_mb, 2),
        }
        print(
            f"OK  throughput={metrics['throughput_tokens_per_s']} tok/s  "
            f"ttft={metrics['time_to_first_token_s']}s  "
            f"peak_vram={metrics['peak_vram_mb']}MB  "
            f"perplexity={metrics['perplexity']}"
        )
        record = new_run_record(
            model_id=model_id,
            quantization=quant.name,
            status="success",
            metrics=metrics,
            vram_timeseries=telemetry.timeseries(),
        )

        del model, tokenizer
        return record

    except torch.cuda.OutOfMemoryError as exc:
        print(f"FAIL  CUDA Out of Memory: {exc}", file=sys.stderr)
        record = new_run_record(
            model_id=model_id,
            quantization=quant.name,
            status="error",
            error="CUDA Out of Memory",
            vram_timeseries=telemetry.timeseries(),
        )
        return record

    except Exception as exc:  # noqa: BLE001 - any other failure must not kill the matrix
        print(f"FAIL  {type(exc).__name__}: {exc}", file=sys.stderr)
        traceback.print_exc()
        record = new_run_record(
            model_id=model_id,
            quantization=quant.name,
            status="error",
            error=f"{type(exc).__name__}: {exc}",
            vram_timeseries=telemetry.timeseries(),
        )
        return record

    finally:
        _cleanup()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--results-path", default=config.RESULTS_PATH)
    parser.add_argument("--max-new-tokens", type=int, default=config.MAX_NEW_TOKENS)
    parser.add_argument("--perplexity-chars", type=int, default=config.PERPLEXITY_CHARS)
    args = parser.parse_args()

    hardware = get_hardware_info()
    print("Hardware:", hardware.to_dict())
    print(f"Device: {DEVICE}")
    print(f"Matrix: {len(config.MODEL_IDS)} models x {len(config.QUANT_CONFIGS)} quant configs "
          f"= {len(config.MODEL_IDS) * len(config.QUANT_CONFIGS)} runs")

    total = len(config.MODEL_IDS) * len(config.QUANT_CONFIGS)
    done = 0
    for model_id in config.MODEL_IDS:
        for quant in config.QUANT_CONFIGS:
            record = run_one(model_id, quant, args)
            append_run(record, hardware, path=Path(args.results_path))
            done += 1
            print(f"[{done}/{total}] appended to {args.results_path}")

    print(f"\nDone. {total} runs written to {args.results_path}")


if __name__ == "__main__":
    main()
