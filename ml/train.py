"""Train an ImageNet-initialized MobileNetV3 on the grouped RealWaste split."""
import argparse
import hashlib
import json
import random
from collections import Counter
from pathlib import Path

import numpy as np
import torch
from sklearn.metrics import f1_score
from torch import nn
from torch.utils.data import DataLoader

from ml.dataset import WasteDataset
from ml.model import ARCHITECTURE, CLASSES, MEAN, STD, build_model


def run(args: argparse.Namespace) -> None:
    config = json.loads(args.config.read_text(encoding="utf-8"))
    config.update({key: getattr(args, key) for key in config if getattr(args, key, None) is not None})
    if (min(config["epochs"], config["batch_size"], config["patience"]) < 1
            or config["fine_tune_epochs"] < 0 or config["size"] < 32 or not 0 <= config["threshold"] <= 1
            or config["learning_rate"] <= 0):
        raise SystemExit("Invalid training configuration.")
    seed = config["seed"]
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.set_num_threads(args.threads)
    device = torch.device(("cuda" if torch.cuda.is_available() else "cpu") if args.device == "auto" else args.device)
    if device.type == "cuda":
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False
    data = {split: WasteDataset(args.root, args.manifest, split, config["size"])
            for split in ("train", "validation", "test")}
    loaders = {split: DataLoader(data[split], batch_size=config["batch_size"], shuffle=split == "train",
                                 generator=torch.Generator().manual_seed(seed))
               for split in ("train", "validation")}
    frequencies = Counter(row["label"] for row in data["train"].rows)
    criterion = nn.CrossEntropyLoss(weight=torch.tensor(
        [len(data["train"]) / (len(CLASSES) * frequencies[label]) for label in CLASSES], device=device))
    model = build_model(pretrained=True).to(device)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    history = []
    best = -1.0
    best_row = None
    for phase, epochs in (("frozen", config["epochs"]), ("fine-tune", config["fine_tune_epochs"])):
        if not epochs:
            continue
        if phase == "fine-tune":
            model.load_state_dict(torch.load(args.output, map_location=device, weights_only=True))
        model.features.requires_grad_(phase == "fine-tune")
        optimizer = torch.optim.AdamW(filter(lambda parameter: parameter.requires_grad, model.parameters()),
                                      lr=config["learning_rate"] * (0.1 if phase == "fine-tune" else 1))
        scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="max", patience=1)
        stale = 0
        for _ in range(epochs):
            row = {"epoch": len(history) + 1, "phase": phase}
            for split, loader in loaders.items():
                training = split == "train"
                model.train(training)
                if phase == "frozen":
                    model.features.eval()
                loss_sum = 0.0
                observed, predicted = [], []
                with torch.set_grad_enabled(training):
                    for images, labels in loader:
                        images, labels = images.to(device), labels.to(device)
                        scores = model(images)
                        loss = criterion(scores, labels)
                        if training:
                            optimizer.zero_grad(set_to_none=True)
                            loss.backward()
                            optimizer.step()
                        loss_sum += loss.item() * len(labels)
                        observed.extend(labels.tolist())
                        predicted.extend(scores.argmax(1).tolist())
                row[f"{split}_loss"] = loss_sum / len(observed)
                row[f"{split}_accuracy"] = sum(a == b for a, b in zip(observed, predicted)) / len(observed)
                row[f"{split}_macro_f1"] = f1_score(observed, predicted, average="macro", zero_division=0)
            history.append(row)
            print(json.dumps(row), flush=True)
            score = row["validation_macro_f1"]
            scheduler.step(score)
            if score > best:
                best, best_row, stale = score, row, 0
                temporary = args.output.with_suffix(".tmp")
                torch.save(model.state_dict(), temporary)
                temporary.replace(args.output)
            else:
                stale += 1
                if stale >= config["patience"]:
                    break
    checksum = hashlib.sha256(args.output.read_bytes()).hexdigest()
    metadata = {
        **config, "architecture": ARCHITECTURE, "classes": CLASSES, "mean": MEAN, "std": STD,
        "dataset": "RealWaste", "version": f"realwaste-{checksum[:12]}", "sha256": checksum,
        "counts": {split: len(dataset) for split, dataset in data.items()},
        "manifest_sha256": hashlib.sha256(args.manifest.read_bytes()).hexdigest(),
        "validation": best_row, "history": history, "device": str(device),
        "torch_version": str(torch.__version__), "training_epochs": len(history),
    }
    args.output.with_suffix(".json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=Path("ml/configs/default.json"))
    parser.add_argument("--root", type=Path, default=Path("datasets/raw"))
    parser.add_argument("--manifest", type=Path, default=Path("datasets/prepared/manifest.csv"))
    parser.add_argument("--output", type=Path, default=Path("weights/model.pt"))
    parser.add_argument("--device", choices=["auto", "cpu", "cuda"], default="auto")
    parser.add_argument("--threads", type=int, default=4)
    for option in ("epochs", "fine-tune-epochs", "batch-size", "size", "seed", "patience"):
        parser.add_argument("--" + option, type=int)
    for option in ("threshold", "learning-rate"):
        parser.add_argument("--" + option, type=float)
    run(parser.parse_args())
