import csv
from pathlib import Path

from PIL import Image, ImageOps
from torch.utils.data import Dataset

from ml.model import CLASSES, transform


class WasteDataset(Dataset):
    def __init__(self, root: Path, manifest: Path, split: str, size: int):
        with manifest.open(encoding="utf-8", newline="") as stream:
            self.rows = [row for row in csv.DictReader(stream) if row["split"] == split]
        if not self.rows:
            raise ValueError(f"No {split} images in {manifest}. Run python -m ml.prepare_dataset first.")
        self.root = root
        self.preprocess = transform(size, training=split == "train")

    def __len__(self) -> int:
        return len(self.rows)

    def image(self, index: int) -> Image.Image:
        with Image.open(self.root / self.rows[index]["path"]) as source:
            return ImageOps.exif_transpose(source).convert("RGB")

    def __getitem__(self, index: int):
        row = self.rows[index]
        return self.preprocess(self.image(index)), CLASSES.index(row["label"])
