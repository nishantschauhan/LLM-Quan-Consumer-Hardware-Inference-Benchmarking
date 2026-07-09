"""Static hardware/environment metadata captured once per benchmark session."""

from __future__ import annotations

import platform
import sys
from dataclasses import asdict, dataclass

import torch

try:
    import pynvml

    _NVML_AVAILABLE = True
except ImportError:  # pragma: no cover - pynvml ships in requirements.txt
    _NVML_AVAILABLE = False


@dataclass
class HardwareInfo:
    gpu_name: str
    driver_version: str
    cuda_version: str
    total_vram_mb: float
    cpu: str
    os: str
    python_version: str
    torch_version: str
    transformers_version: str

    def to_dict(self) -> dict:
        return asdict(self)


def _query_gpu() -> tuple[str, str, float]:
    """Returns (gpu_name, driver_version, total_vram_mb). Falls back gracefully off-GPU."""
    if not _NVML_AVAILABLE:
        return "N/A (pynvml not installed)", "N/A", 0.0

    try:
        pynvml.nvmlInit()
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)
        name = pynvml.nvmlDeviceGetName(handle)
        if isinstance(name, bytes):
            name = name.decode("utf-8")
        driver_version = pynvml.nvmlSystemGetDriverVersion()
        if isinstance(driver_version, bytes):
            driver_version = driver_version.decode("utf-8")
        mem_info = pynvml.nvmlDeviceGetMemoryInfo(handle)
        total_vram_mb = mem_info.total / (1024 * 1024)
        pynvml.nvmlShutdown()
        return name, driver_version, total_vram_mb
    except Exception as exc:  # no NVIDIA GPU present, driver issue, etc.
        return f"N/A ({exc})", "N/A", 0.0


def get_hardware_info() -> HardwareInfo:
    gpu_name, driver_version, total_vram_mb = _query_gpu()

    try:
        import transformers

        transformers_version = transformers.__version__
    except ImportError:
        transformers_version = "N/A"

    return HardwareInfo(
        gpu_name=gpu_name,
        driver_version=driver_version,
        cuda_version=torch.version.cuda or "N/A",
        total_vram_mb=round(total_vram_mb, 2),
        cpu=platform.processor() or platform.machine(),
        os=f"{platform.system()} {platform.release()}",
        python_version=sys.version.split()[0],
        torch_version=torch.__version__,
        transformers_version=transformers_version,
    )
