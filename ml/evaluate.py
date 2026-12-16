"""Evaluate a trained checkpoint and generate held-out reports."""
import argparse
import hashlib
import json
from pathlib import Path

import matplotlib
import pandas as pd
import seaborn as sns
import torch
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

from ml.dataset import WasteDataset
from ml.model import CLASSES, Classifier

matplotlib.use("Agg")
import matplotlib.pyplot as plt


def evaluate(args: argparse.Namespace) -> None:
    torch.set_num_threads(args.threads)
    model = Classifier(args.weights, args.device)
    if model.metadata["manifest_sha256"] != hashlib.sha256(args.manifest.read_bytes()).hexdigest():
        raise SystemExit("Test manifest differs from the manifest saved during training.")
    validation = WasteDataset(args.root, args.manifest, "validation", model.metadata["size"])
    test = WasteDataset(args.root, args.manifest, "test", model.metadata["size"])
    threshold = model.metadata["threshold"]
    validation_rows = []
    for index, row in enumerate(validation.rows):
        top, _ = model.predict(validation.image(index))
        validation_rows.append((top[0]["confidence"], top[0]["category"] == row["label"]))
    coverage = [{"threshold": cutoff, "routed": len(routed), "coverage": len(routed) / len(validation),
                 "routed_accuracy": sum(routed) / len(routed) if routed else None}
                for cutoff in sorted({0.5, 0.6, 0.7, 0.8, 0.9, threshold})
                for routed in [[correct for confidence, correct in validation_rows if confidence >= cutoff]]]
    observed, predicted, times, examples = [], [], [], []
    model.predict(test.image(0))
    for index, row in enumerate(test.rows):
        top, elapsed = model.predict(test.image(index))
        result = top[0]
        observed.append(row["label"])
        predicted.append(result["category"])
        times.append(elapsed)
        examples.append({"path": row["path"], "actual": row["label"], **result,
                         "correct": row["label"] == result["category"]})
    args.output.mkdir(parents=True, exist_ok=True)
    report = classification_report(observed, predicted, labels=CLASSES, output_dict=True, zero_division=0)
    pd.DataFrame(report).transpose().to_csv(args.output / "classification_report.csv")
    for normalized, filename in ((None, "confusion_matrix"), ("true", "normalized_confusion_matrix")):
        matrix = confusion_matrix(observed, predicted, labels=CLASSES, normalize=normalized)
        fig, axis = plt.subplots(figsize=(8, 6))
        sns.heatmap(matrix, annot=True, fmt=".2f" if normalized else "d", cmap="Blues", ax=axis,
                    xticklabels=CLASSES, yticklabels=CLASSES)
        axis.set(xlabel="Predicted class", ylabel="Actual class")
        fig.savefig(args.output / f"{filename}.png", dpi=160, bbox_inches="tight")
        plt.close(fig)
    for metric in ("accuracy", "loss"):
        fig, axis = plt.subplots(figsize=(8, 4))
        history = model.metadata["history"]
        for split in ("train", "validation"):
            axis.plot([row["epoch"] for row in history], [row[f"{split}_{metric}"] for row in history], label=split)
        axis.set(xlabel="Epoch", ylabel=metric.title())
        axis.legend()
        fig.savefig(args.output / f"training_{metric}.png", dpi=160, bbox_inches="tight")
        plt.close(fig)
    metrics = {
        **model.metadata, "accuracy": accuracy_score(observed, predicted),
        "macro_f1": report["macro avg"]["f1-score"], "weighted_f1": report["weighted avg"]["f1-score"],
        "per_class": {label: report[label] for label in CLASSES},
        "confusion_matrix": confusion_matrix(observed, predicted, labels=CLASSES).tolist(),
        "normalized_confusion_matrix": confusion_matrix(observed, predicted, labels=CLASSES, normalize="true").tolist(),
        "model_bytes": args.weights.stat().st_size, "average_inference_ms": sum(times) / len(times),
        "evaluation_device": args.device, "validation_threshold_analysis": coverage,
        "examples": [row for correct in (True, False)
                     for row in [item for item in examples if item["correct"] == correct][:6]],
    }
    (args.output / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    (args.output / "evaluation_summary.md").write_text(
        f"# RealWaste held-out evaluation\n\n"
        f"Checkpoint `{metrics['version']}` classified {len(test)} grouped test images.\n\n"
        f"- Accuracy {metrics['accuracy']:.2%}\n- Macro F1 {metrics['macro_f1']:.4f}\n"
        f"- Weighted F1 {metrics['weighted_f1']:.4f}\n"
        f"- Mean single-image inference {metrics['average_inference_ms']:.2f} ms on {args.device}\n"
        "\nSee metrics.json for per-class results, validation threshold coverage, and prediction examples.\n",
        encoding="utf-8",
    )
    print((args.output / "evaluation_summary.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path("datasets/raw"))
    parser.add_argument("--manifest", type=Path, default=Path("datasets/prepared/manifest.csv"))
    parser.add_argument("--weights", type=Path, default=Path("weights/model.pt"))
    parser.add_argument("--output", type=Path, default=Path("reports"))
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    parser.add_argument("--threads", type=int, default=4)
    evaluate(parser.parse_args())
