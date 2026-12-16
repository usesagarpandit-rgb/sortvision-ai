"""Prepare grouped RealWaste splits and a labelled local demonstration set."""
import argparse
import csv
import hashlib
import json
import shutil
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import cv2
import matplotlib
import numpy as np
from PIL import Image, ImageOps
from sklearn.model_selection import StratifiedGroupKFold

matplotlib.use("Agg")
import matplotlib.pyplot as plt

URL = "https://archive.ics.uci.edu/static/public/908/realwaste.zip"
SOURCE = "https://doi.org/10.24432/C5SS4G"
LABELS = {name: name.lower() for name in ("Cardboard", "Glass", "Metal", "Paper", "Plastic")}
LABELS.update({"Food Organics": "organic", "Vegetation": "organic"})
CLASSES = sorted(set(LABELS.values()))


def prepare(root: Path, seed: int, groups_file: Path | None = None) -> None:
    manual_groups = {}
    if groups_file:
        with groups_file.open(encoding="utf-8", newline="") as stream:
            manual_groups = {row["path"]: row["group"] for row in csv.DictReader(stream)}
    rows, parents, hashes, known_groups = [], [], [], {}
    exact = {}
    bad, duplicates = [], []
    buckets = defaultdict(list)

    def leader(index: int) -> int:
        while parents[index] != index:
            parents[index] = parents[parents[index]]
            index = parents[index]
        return index

    def join(first: int, second: int) -> None:
        parents[leader(first)] = leader(second)

    for path in sorted(root.rglob("*")):
        if path.parent.name not in LABELS or path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        relative = path.relative_to(root).as_posix()
        try:
            with Image.open(path) as image:
                original = ImageOps.exif_transpose(image).convert("RGB")
                digest = hashlib.sha256(str(original.size).encode() + original.tobytes()).digest()
                gray = cv2.cvtColor(np.asarray(original), cv2.COLOR_RGB2GRAY)
                small = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
                signature = int.from_bytes(np.packbits(small[:, 1:] > small[:, :-1]).tobytes(), "big")
        except (OSError, ValueError, Image.DecompressionBombError):
            bad.append(relative)
            continue
        label = LABELS[path.parent.name]
        index = len(rows)
        rows.append({"path": relative, "label": label})
        parents.append(index)
        hashes.append(signature)
        if digest in exact:
            join(index, exact[digest])
            duplicates.append(index)
        else:
            exact[digest] = index
        # Four 16-bit bands guarantee a shared band at Hamming distance <= 3.
        for band in range(4):
            key = (band, (signature >> (16 * band)) & 65535)
            for other in buckets[key]:
                if (signature ^ hashes[other]).bit_count() <= 3:
                    join(index, other)
            buckets[key].append(index)
        group = manual_groups.get(relative)
        if group:
            join(index, known_groups.setdefault(group, index))

    cluster_labels = defaultdict(set)
    for i, row in enumerate(rows):
        cluster_labels[leader(i)].add(row["label"])
    conflicting = {group for group, labels in cluster_labels.items() if len(labels) > 1}
    duplicates_set = set(duplicates)
    rows = [dict(row, group=leader(i)) for i, row in enumerate(rows)
            if i not in duplicates_set and leader(i) not in conflicting]
    labels = [row["label"] for row in rows]
    groups = [row["group"] for row in rows]
    if any(len({row["group"] for row in rows if row["label"] == label}) < 7 for label in CLASSES):
        raise SystemExit("Need at least seven distinct valid groups per class. Check the RealWaste input directory.")
    folds = StratifiedGroupKFold(7, shuffle=True, random_state=seed)
    for fold, (_, indices) in enumerate(folds.split(rows, labels, groups)):
        for index in indices:
            rows[index]["split"] = {0: "test", 1: "validation"}.get(fold, "train")
    counts = {split: dict(Counter(row["label"] for row in rows if row["split"] == split))
              for split in ("train", "validation", "test")}
    if any(set(count) != set(CLASSES) for count in counts.values()):
        raise SystemExit("Grouped split omitted a class. Review group assignments or choose a different seed.")
    output = Path("datasets/prepared")
    output.mkdir(parents=True, exist_ok=True)
    with (output / "manifest.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["path", "label", "group", "split"])
        writer.writeheader()
        writer.writerows(rows)
    audit = {"dataset": "RealWaste", "source": SOURCE, "seed": seed, "counts": counts,
             "corrupt": bad, "duplicates": len(duplicates), "conflicting_groups": len(conflicting)}
    (output / "audit.json").write_text(json.dumps(audit, indent=2), encoding="utf-8")

    samples = Path("samples")
    (samples / "images").mkdir(parents=True, exist_ok=True)
    with (samples / "manifest.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["path", "label", "source", "original"])
        writer.writeheader()
        for label in CLASSES:
            row = next(row for row in rows if row["label"] == label and row["split"] == "test")
            destination = Path("images") / (label + Path(row["path"]).suffix.lower())
            shutil.copyfile(root / row["path"], samples / destination)
            writer.writerow({"path": destination.as_posix(), "label": label, "source": SOURCE, "original": row["path"]})
    reports = Path("reports")
    reports.mkdir(exist_ok=True)
    figure, axis = plt.subplots(figsize=(8, 4))
    bottom = np.zeros(len(CLASSES))
    for split, count in counts.items():
        values = [count.get(label, 0) for label in CLASSES]
        axis.bar(CLASSES, values, bottom=bottom, label=split)
        bottom += values
    axis.set_ylabel("Images")
    axis.legend()
    figure.savefig(reports / "class_distribution.png", bbox_inches="tight", dpi=160)
    plt.close(figure)
    print(json.dumps(audit, indent=2))


def download(root: Path) -> None:
    archive = Path("datasets/realwaste.zip")
    archive.parent.mkdir(exist_ok=True)
    if not archive.exists():
        temporary = archive.with_suffix(".part")
        urllib.request.urlretrieve(URL, temporary)
        temporary.replace(archive)
    with zipfile.ZipFile(archive) as source:
        for member in source.infolist():
            if member.is_dir() or Path(member.filename).suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
                continue
            destination = (root / member.filename).resolve()
            if not destination.is_relative_to(root.resolve()):
                raise ValueError("Archive contains an invalid image path")
            destination.parent.mkdir(parents=True, exist_ok=True)
            with source.open(member) as origin, destination.open("wb") as target:
                shutil.copyfileobj(origin, target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path("datasets/raw"))
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--groups", type=Path, help="Optional CSV mapping relative path to known original/capture group")
    args = parser.parse_args()
    if args.download:
        download(args.root)
    prepare(args.root, args.seed, args.groups)
