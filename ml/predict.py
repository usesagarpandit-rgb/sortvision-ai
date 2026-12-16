import argparse
import json
from pathlib import Path

from PIL import Image, ImageOps

from ml.model import Classifier


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Classify a local image with a trained checkpoint.")
    parser.add_argument("--image", type=Path, required=True)
    parser.add_argument("--weights", type=Path, default=Path("weights/model.pt"))
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    args = parser.parse_args()
    model = Classifier(args.weights, args.device)
    with Image.open(args.image) as source:
        top, elapsed = model.predict(ImageOps.exif_transpose(source).convert("RGB"))
    route = top[0]["category"] if top[0]["confidence"] >= model.metadata["threshold"] else "unknown"
    print(json.dumps({"top_predictions": top, "destination": route, "inference_ms": elapsed}, indent=2))
