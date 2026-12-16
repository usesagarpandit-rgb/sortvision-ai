import csv
import hashlib
import io
import json
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.schemas import RecordView
from backend.app.settings import MAX_BYTES, MAX_PIXELS
from backend.app.storage import Record

FORMATS = {"JPEG", "PNG", "WEBP"}


def read_image(payload: bytes) -> Image.Image:
    if len(payload) > MAX_BYTES:
        raise HTTPException(413, "Images must be 10 MB or smaller.")
    try:
        with Image.open(io.BytesIO(payload)) as image:
            if image.format not in FORMATS:
                raise HTTPException(415, "Supported formats are JPEG, PNG and WebP.")
            if image.width * image.height > MAX_PIXELS:
                raise HTTPException(413, "The image exceeds the 24 megapixel limit.")
            if getattr(image, "is_animated", False):
                raise HTTPException(415, "Use a still image.")
            image.verify()
        with Image.open(io.BytesIO(payload)) as image:
            return ImageOps.exif_transpose(image).convert("RGB")
    except Image.DecompressionBombError as exc:
        raise HTTPException(413, "The image exceeds the pixel limit.") from exc
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise HTTPException(422, "The image could not be decoded. Choose a valid JPEG, PNG or WebP.") from exc


def record_view(row: Record) -> RecordView:
    return RecordView.model_validate({
        **{key: getattr(row, key) for key in RecordView.model_fields if key != "image_url"},
        "image_url": f"/api/history/{row.id}/image",
    })


def classify(session: Session, state, file: bytes, filename: str, source: str, record_id: UUID) -> RecordView:
    identifier = str(record_id)
    digest = hashlib.sha256(file).hexdigest()
    existing = session.get(Record, identifier)
    if existing:
        if existing.request_digest != digest:
            raise HTTPException(409, "This request ID was already used for another image.")
        return record_view(existing)
    image = read_image(file)
    if state.model is None:
        raise HTTPException(503, "Trained model unavailable. Prepare RealWaste, train the model and restart the backend.")
    top, elapsed = state.model.predict(image)
    best = top[0]
    uncertain = best["confidence"] < state.threshold
    row = Record(
        id=identifier, image_name=f"{uuid4()}.jpg", original_filename=filename.replace("\\", "/").split("/")[-1][:255],
        source=source, predicted_category=best["category"], confidence=best["confidence"], top_predictions=top,
        destination="unknown" if uncertain else best["category"], inference_ms=elapsed,
        model_version=state.model.metadata["version"], sorting_status="pending", manual_review=uncertain,
        request_digest=digest,
    )
    session.add(row)
    try:
        session.flush()
    except IntegrityError:
        session.rollback()
        existing = session.get(Record, identifier)
        if existing is None or existing.request_digest != digest:
            raise HTTPException(409, "This request ID conflicts with another image.")
        return record_view(existing)
    path = state.uploads / row.image_name
    try:
        image.thumbnail((1600, 1600))
        image.save(path, "JPEG", quality=88, optimize=True)
        session.commit()
    except Exception:
        session.rollback()
        path.unlink(missing_ok=True)
        raise
    return record_view(row)


def read_samples(root: Path) -> list[dict]:
    manifest = root / "manifest.csv"
    if not manifest.exists():
        return []
    with manifest.open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    samples = []
    for row in rows:
        path = (root / row["path"]).resolve()
        if (path.is_relative_to((root / "images").resolve()) and path.is_file()
                and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}):
            samples.append({"path": row["path"], "label": row["label"], "source": row["source"],
                            "id": str(len(samples)), "image_url": f"/api/samples/{len(samples)}/image"})
    return samples


def export_csv(rows) -> str:
    stream = io.StringIO(newline="")
    keys = [key for key in RecordView.model_fields if key != "image_url"]
    writer = csv.DictWriter(stream, fieldnames=keys)
    writer.writeheader()
    for row in rows:
        values = {key: getattr(row, key) for key in keys}
        values["top_predictions"] = json.dumps(values["top_predictions"], separators=(",", ":"))
        # Avoid spreadsheet formula evaluation in user-controlled strings.
        name = values["original_filename"]
        if name.lstrip().startswith(("=", "+", "-", "@")) or name.startswith(("\t", "\r", "\n")):
            values["original_filename"] = "'" + name
        writer.writerow(values)
    return stream.getvalue()
