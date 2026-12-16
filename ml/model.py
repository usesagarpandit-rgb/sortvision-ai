"""Model and inference contract shared by training and the application."""
import hashlib
import json
from pathlib import Path
from time import perf_counter

import torch
from PIL import Image
from torch import nn
from torchvision import models, transforms

CLASSES = ["cardboard", "glass", "metal", "organic", "paper", "plastic"]
ARCHITECTURE = "mobilenet_v3_large"
MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]


def build_model(pretrained: bool = False) -> nn.Module:
    weights = models.MobileNet_V3_Large_Weights.DEFAULT if pretrained else None
    model = models.mobilenet_v3_large(weights=weights)
    model.classifier[-1] = nn.Linear(model.classifier[-1].in_features, len(CLASSES))
    return model


def transform(size: int, training: bool = False) -> transforms.Compose:
    if training:
        resize = [
            transforms.RandomResizedCrop(size, scale=(0.75, 1), ratio=(0.85, 1.18)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomRotation(12),
            transforms.ColorJitter(brightness=0.18, contrast=0.18),
        ]
    else:
        resize = [transforms.Resize((size, size), antialias=True)]
    return transforms.Compose([*resize, transforms.ToTensor(), transforms.Normalize(MEAN, STD)])


class Classifier:
    def __init__(self, path: Path, device: str = "cpu"):
        if not path.is_file():
            raise FileNotFoundError("Trained checkpoint missing. Run python -m ml.train after preparing RealWaste.")
        self.metadata = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))
        if (self.metadata["classes"] != CLASSES or self.metadata["architecture"] != ARCHITECTURE
                or self.metadata["mean"] != MEAN or self.metadata["std"] != STD):
            raise ValueError("Checkpoint metadata is incompatible with this version of SortVision AI.")
        checksum = self.metadata.get("sha256")
        if checksum and hashlib.sha256(path.read_bytes()).hexdigest() != checksum:
            raise ValueError("Checkpoint SHA-256 does not match the accompanying metadata.")
        self.device = torch.device(device)
        self.model = build_model().to(self.device)
        self.model.load_state_dict(torch.load(path, map_location=self.device, weights_only=True))
        self.model.eval()
        self.preprocess = transform(self.metadata["size"])

    @torch.inference_mode()
    def predict(self, image: Image.Image) -> tuple[list[dict], float]:
        start = perf_counter()
        inputs = self.preprocess(image).unsqueeze(0).to(self.device)
        probabilities, indices = self.model(inputs).softmax(dim=1).topk(3)
        top = [{"category": CLASSES[index], "confidence": value}
               for value, index in zip(probabilities[0].tolist(), indices[0].tolist())]
        return top, (perf_counter() - start) * 1000
