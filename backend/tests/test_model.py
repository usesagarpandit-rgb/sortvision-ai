import json

import pytest
import torch
from PIL import Image

from ml.model import ARCHITECTURE, CLASSES, MEAN, STD, Classifier, build_model, transform


def test_preprocessing():
    image = Image.new("RGB", (97, 50), (255, 0, 0))
    tensor = transform(64)(image)
    assert tensor.shape == (3, 64, 64)
    assert tensor[0, 0, 0].item() == pytest.approx((1 - MEAN[0]) / STD[0], rel=1e-5)
    assert tensor[1, 0, 0].item() == pytest.approx(-MEAN[1] / STD[1], rel=1e-5)


def test_isolated_checkpoint_roundtrip(tmp_path):
    # Random weights verify serialization only, with no accuracy or production artifact claim.
    torch.set_num_threads(2)
    path = tmp_path / "serialization-fixture.pt"
    torch.save(build_model().state_dict(), path)
    path.with_suffix(".json").write_text(json.dumps({
        "architecture": ARCHITECTURE, "classes": CLASSES, "size": 64, "mean": MEAN, "std": STD,
    }), encoding="utf-8")
    model = Classifier(path)
    predictions, elapsed = model.predict(Image.new("RGB", (32, 32)))
    assert len(predictions) == 3
    assert predictions[0]["confidence"] >= predictions[-1]["confidence"]
    assert elapsed > 0
    with pytest.raises(FileNotFoundError):
        Classifier(tmp_path / "missing.pt")
