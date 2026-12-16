import json
import os
from dataclasses import dataclass
from pathlib import Path

from backend.app.schemas import BinConfiguration

ROOT = Path(__file__).resolve().parents[2]
MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 24_000_000


@dataclass(frozen=True)
class Settings:
    data: Path = ROOT / "data"
    weights: Path = ROOT / "weights/model.pt"
    reports: Path = ROOT / "reports"
    samples: Path = ROOT / "samples"
    categories: Path = Path(__file__).with_name("categories.json")
    origins: tuple[str, ...] = ("http://localhost:5173", "http://127.0.0.1:5173")
    threshold: float | None = None
    device: str = "cpu"

    @classmethod
    def from_env(cls):
        default = cls()
        threshold = os.getenv("SORTVISION_THRESHOLD")
        return cls(
            data=Path(os.getenv("SORTVISION_DATA", str(default.data))),
            weights=Path(os.getenv("SORTVISION_WEIGHTS", str(default.weights))),
            reports=Path(os.getenv("SORTVISION_REPORTS", str(default.reports))),
            categories=Path(os.getenv("SORTVISION_CATEGORIES", str(default.categories))),
            origins=tuple(os.getenv("SORTVISION_ORIGINS", ",".join(default.origins)).split(",")),
            threshold=float(threshold) if threshold else None,
            device=os.getenv("SORTVISION_DEVICE", "cpu"),
        )


def load_categories(path: Path) -> dict:
    entries = [BinConfiguration.model_validate(entry) for entry in json.loads(path.read_text(encoding="utf-8"))]
    categories = {entry.id: entry.model_dump() for entry in entries}
    if (len(entries) != 7 or len({entry.bin_id for entry in entries}) != 7
            or set(categories) != {"cardboard", "glass", "metal", "paper", "plastic", "organic", "unknown"}):
        raise ValueError("Bin configuration must contain all six material IDs and unknown.")
    return categories
