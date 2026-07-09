"""GPU telemetry: background VRAM sampling + timing helpers for one benchmark run."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field

import torch

try:
    import pynvml

    _NVML_AVAILABLE = True
except ImportError:  # pragma: no cover
    _NVML_AVAILABLE = False


@dataclass
class VramSample:
    t_seconds: float
    vram_mb: float
    phase: str  # "loading" | "inference"


@dataclass
class TelemetrySession:
    """Polls VRAM usage on a background thread for the duration of a `with` block.

    Samples are tagged with a `phase` label so the dashboard can plot VRAM spikes
    during model loading separately from inference.
    """

    device_index: int = 0
    interval_seconds: float = 0.05
    samples: list[VramSample] = field(default_factory=list)

    _thread: threading.Thread | None = field(default=None, init=False, repr=False)
    _stop_event: threading.Event = field(default_factory=threading.Event, init=False, repr=False)
    _phase: str = field(default="loading", init=False, repr=False)
    _start_time: float = field(default=0.0, init=False, repr=False)
    _handle: object = field(default=None, init=False, repr=False)

    def __post_init__(self):
        self._stop_event = threading.Event()

    def set_phase(self, phase: str) -> None:
        self._phase = phase

    def _poll_vram_mb(self) -> float:
        if _NVML_AVAILABLE and self._handle is not None:
            try:
                mem_info = pynvml.nvmlDeviceGetMemoryInfo(self._handle)
                return mem_info.used / (1024 * 1024)
            except Exception:
                pass
        if torch.cuda.is_available():
            return torch.cuda.memory_allocated(self.device_index) / (1024 * 1024)
        return 0.0

    def _run(self) -> None:
        while not self._stop_event.is_set():
            vram_mb = self._poll_vram_mb()
            self.samples.append(
                VramSample(
                    t_seconds=time.perf_counter() - self._start_time,
                    vram_mb=round(vram_mb, 2),
                    phase=self._phase,
                )
            )
            self._stop_event.wait(self.interval_seconds)

    def __enter__(self) -> "TelemetrySession":
        if _NVML_AVAILABLE:
            try:
                pynvml.nvmlInit()
                self._handle = pynvml.nvmlDeviceGetHandleByIndex(self.device_index)
            except Exception:
                self._handle = None
        self._start_time = time.perf_counter()
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self._stop_event.set()
        if self._thread is not None:
            self._thread.join(timeout=2 * self.interval_seconds + 1)
        if _NVML_AVAILABLE and self._handle is not None:
            try:
                pynvml.nvmlShutdown()
            except Exception:
                pass

    @property
    def peak_vram_mb(self) -> float:
        if not self.samples:
            return 0.0
        return max(s.vram_mb for s in self.samples)

    def timeseries(self) -> list[dict]:
        return [{"t": s.t_seconds, "vram_mb": s.vram_mb, "phase": s.phase} for s in self.samples]


class StopWatch:
    """Simple high-resolution timer for TTFT / total generation time."""

    def __init__(self):
        self._start: float | None = None

    def start(self) -> None:
        self._start = time.perf_counter()

    def elapsed(self) -> float:
        if self._start is None:
            raise RuntimeError("StopWatch.start() was not called")
        return time.perf_counter() - self._start
