import io
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.app.main import create_app
from backend.app.settings import MAX_BYTES, Settings


class TestPredictor:
    """Isolated service double for verifying routing and storage contracts."""
    __test__ = False
    metadata = {"version": "test-double", "threshold": 0.7}

    def predict(self, image: Image.Image):
        assert image.mode == "RGB"
        confidence = 0.91 if image.getpixel((0, 0))[0] > 100 else 0.61
        return [
            {"category": "paper", "confidence": confidence},
            {"category": "cardboard", "confidence": 0.05},
            {"category": "metal", "confidence": 0.02},
        ], 12.0


@pytest.fixture
def client(tmp_path):
    config = Settings(data=tmp_path, reports=tmp_path, samples=tmp_path)
    with TestClient(create_app(config, lambda _: TestPredictor())) as test_client:
        yield test_client


def picture(color: int = 225, format: str = "PNG") -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (24, 16), (color, 0, 0)).save(buffer, format=format)
    return buffer.getvalue()


def upload(client, payload=None, identifier=None, name="paper.png"):
    return client.post("/api/classify", files={"file": (name, picture() if payload is None else payload)},
                       data={"request_id": str(identifier or uuid4()), "source": "upload"})


def test_health_and_categories(client):
    assert client.get("/api/health").json()["status"] == "ok"
    assert client.get("/api/model/status").json()["available"]
    assert client.get("/api/model/metrics").json()["status"] == "pending"
    bins = client.get("/api/categories").json()
    assert len(bins) == 7
    assert next(item for item in bins if item["id"] == "paper")["bin"] == "Blue bin"


@pytest.mark.parametrize("format", ["JPEG", "PNG", "WEBP"])
def test_upload_formats_and_prediction_structure(client, format):
    response = upload(client, picture(format=format))
    assert response.status_code == 201, response.text
    result = response.json()
    assert len(result["top_predictions"]) == 3
    assert result["destination"] == result["predicted_category"] == "paper"
    assert result["sorting_status"] == "pending"
    assert client.get(result["image_url"]).headers["content-type"] == "image/jpeg"


@pytest.mark.parametrize(("payload", "expected"), [(b"broken", 422), (picture(format="BMP"), 415),
                                                    (b"x" * (MAX_BYTES + 1), 413),
                                                    (b"x" * (MAX_BYTES + 300_000), 413)])
def test_image_errors(client, payload, expected):
    assert upload(client, payload).status_code == expected
    assert client.get("/api/history").json()["total"] == 0


def test_missing_checkpoint(tmp_path):
    config = Settings(data=tmp_path, weights=tmp_path / "missing.pt")
    with TestClient(create_app(config)) as client:
        assert client.get("/api/model/status").json()["available"] is False
        assert upload(client).status_code == 503


def test_idempotency_correction_statistics_and_deletion(client):
    identifier = uuid4()
    first = upload(client, picture(10), identifier, "=unsafe.png")
    assert first.status_code == 201
    record = first.json()
    assert record["manual_review"] and record["destination"] == "unknown"
    assert upload(client, picture(10), identifier).json() == record
    assert upload(client, picture(), identifier).status_code == 409
    assert client.get("/api/history?category=unknown&min_confidence=0.6").json()["total"] == 1
    assert client.get("/api/history?search=nonmatch").json()["total"] == 0
    assert client.get("/api/history?start=2000-01-01&end=2000-01-02").json()["total"] == 0
    assert client.get("/api/history?max_confidence=0.6").json()["total"] == 0
    assert client.get("/api/history?min_confidence=0.9&max_confidence=0.2").status_code == 422
    corrected = client.patch(f"/api/history/{identifier}/correction", json={"category": "organic"}).json()
    assert corrected["predicted_category"] == "paper"
    assert corrected["corrected_category"] == corrected["destination"] == "organic"
    assert "'=unsafe.png" in client.get("/api/export/csv?category=organic").text
    assert "unsafe.png" not in client.get("/api/export/csv?category=glass").text
    assert client.post(f"/api/sorting/{identifier}/complete").status_code == 409
    assert client.post(f"/api/sorting/{identifier}/start").json()["sorting_status"] == "sorting"
    assert client.patch(f"/api/history/{identifier}/correction", json={"category": "glass"}).status_code == 409
    first_completion = client.post(f"/api/sorting/{identifier}/complete").json()
    assert first_completion["completed_at"]
    assert client.post(f"/api/sorting/{identifier}/complete").json() == first_completion
    assert client.post(f"/api/sorting/{identifier}/start").json() == first_completion
    analytics = client.get("/api/analytics").json()
    assert analytics["total"] == analytics["manual"] == analytics["corrections"] == 1
    assert analytics["manual_rate"] == 1
    assert analytics["average_confidence"] == pytest.approx(0.61)
    assert analytics["average_inference_ms"] == pytest.approx(12)
    assert next(item for item in client.get("/api/bins").json() if item["id"] == "organic")["count"] == 1
    assert client.delete(f"/api/history/{identifier}").status_code == 204
    assert client.get(record["image_url"]).status_code == 404
    assert client.get("/api/analytics").json()["total"] == 0


def test_database_persists_and_clear_requires_confirmation(tmp_path):
    config = Settings(data=tmp_path)
    with TestClient(create_app(config, lambda _: TestPredictor())) as client:
        record = upload(client).json()
    with TestClient(create_app(config, lambda _: TestPredictor())) as client:
        assert client.get(f"/api/history/{record['id']}").json() == record
        assert client.request("DELETE", "/api/history", json={"confirm": False}).status_code == 422
        assert client.request("DELETE", "/api/history", json={"confirm": True}).status_code == 204
        assert not list((tmp_path / "uploads").glob("*"))


def test_batch_mixed_results(client):
    files = [("files", ("valid.png", picture())), ("files", ("bad.jpg", b"broken"))]
    result = client.post("/api/classify/batch", files=files)
    assert result.status_code == 207
    assert result.json()[0]["record"]["destination"] == "paper"
    assert result.json()[1]["status"] == 422


def test_real_checkpoint_when_present(tmp_path):
    weights = Path("weights/model.pt")
    if not weights.is_file() or not weights.with_suffix(".json").is_file():
        pytest.skip("No local trained checkpoint.")
    with TestClient(create_app(Settings(data=tmp_path, weights=weights))) as client:
        assert client.get("/api/model/status").json()["available"]
        result = upload(client).json()
        assert len(result["top_predictions"]) == 3
        assert 0 <= result["confidence"] <= 1
