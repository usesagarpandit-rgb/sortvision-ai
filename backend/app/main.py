import json
import logging
import os
from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.orm import Session

from backend.app.analytics import summarize
from backend.app.schemas import BinConfiguration, Category, ClearRequest, Correction, HistoryPage, RecordView, Source, Status
from backend.app.services import classify, export_csv, read_samples, record_view
from backend.app.settings import MAX_BYTES, Settings, load_categories
from backend.app.storage import Record, now, open_database

logger = logging.getLogger("sortvision")
REPORTS = {"confusion_matrix.png", "normalized_confusion_matrix.png", "training_accuracy.png",
           "training_loss.png", "class_distribution.png"}


def load_model(settings: Settings):
    if not settings.weights.exists():
        return None
    import torch

    from ml.model import Classifier

    torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
    return Classifier(settings.weights, settings.device)


def filtered(start: date | None, end: date | None, category: Category | None = None,
             status: Status | None = None, search: str = "", min_confidence: float = 0,
             max_confidence: float = 1):
    query = select(Record).order_by(Record.timestamp.desc(), Record.id)
    if start and end and start > end:
        raise HTTPException(422, "Start date must be before or equal to end date.")
    if start:
        query = query.where(Record.timestamp >= start.isoformat())
    if end and end < date.max:
        query = query.where(Record.timestamp < (end + timedelta(days=1)).isoformat())
    if category:
        query = query.where(or_(Record.predicted_category == category, Record.destination == category))
    if status:
        query = query.where(Record.sorting_status == status)
    if search:
        query = query.where(Record.original_filename.icontains(search, autoescape=True))
    if min_confidence > max_confidence:
        raise HTTPException(422, "Minimum confidence must be less than or equal to maximum confidence.")
    return query.where(Record.confidence.between(min_confidence, max_confidence))


def create_app(settings: Settings | None = None, model_loader=load_model) -> FastAPI:
    settings = settings or Settings.from_env()
    if settings.threshold is not None and not 0 <= settings.threshold <= 1:
        raise ValueError("SORTVISION_THRESHOLD must be between 0 and 1.")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        state = app.state
        state.categories = load_categories(settings.categories)
        state.uploads = settings.data / "uploads"
        state.uploads.mkdir(parents=True, exist_ok=True)
        engine, state.sessions = open_database(settings.data / "sortvision.db")
        state.model, state.model_error = None, None
        try:
            state.model = model_loader(settings)
        except Exception:
            logger.exception("Could not load classifier")
            state.model_error = "Checkpoint could not be loaded. Check the backend log and checkpoint metadata."
        state.threshold = settings.threshold if settings.threshold is not None else (
            state.model.metadata["threshold"] if state.model else 0.7)
        try:
            yield
        finally:
            engine.dispose()

    app = FastAPI(title="SortVision AI", version="1.0.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.origins), allow_methods=["*"], allow_headers=["*"])

    class UploadLimit:
        """Bound multipart requests before they can fill the upload spool."""
        def __init__(self, app):
            self.app = app

        async def __call__(self, scope, receive, send):
            if scope["type"] != "http" or scope["path"] not in {"/api/classify", "/api/classify/batch"}:
                await self.app(scope, receive, send)
                return
            limit = MAX_BYTES * (5 if scope["path"].endswith("/batch") else 1) + 256_000
            size = 0

            async def bounded_receive():
                nonlocal size
                message = await receive()
                size += len(message.get("body", b""))
                if size > limit:
                    raise HTTPException(413, "Upload exceeds the request size limit.")
                return message

            await self.app(scope, bounded_receive, send)

    app.add_middleware(UploadLimit)

    def database(request: Request):
        with request.app.state.sessions() as session:
            yield session

    def get_row(session: Session, identifier: UUID) -> Record:
        row = session.get(Record, str(identifier))
        if row is None:
            raise HTTPException(404, "Classification record not found.")
        return row

    @app.get("/api/health")
    def health():
        return {"status": "ok", "service": "SortVision AI"}

    @app.get("/api/model/status")
    def model_status():
        model = app.state.model
        return {"available": model is not None, "threshold": app.state.threshold,
                "metadata": model.metadata if model else None,
                "message": None if model else app.state.model_error or "Prepare RealWaste and run python -m ml.train."}

    def metrics_data():
        report = settings.reports / "metrics.json"
        if not report.is_file():
            return None
        try:
            return json.loads(report.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            logger.exception("Could not read evaluation report")
            return None

    @app.get("/api/model/metrics")
    def metrics():
        data = metrics_data()
        current = app.state.model
        if not data or (current and data.get("version") != current.metadata["version"]):
            return {"status": "pending", "metrics": None}
        return {"status": "available", "metrics": data}

    @app.get("/api/model/reports/{name}")
    def report_image(name: str):
        path = settings.reports / name
        if name not in REPORTS or not path.is_file():
            raise HTTPException(404, "Report is unavailable.")
        return FileResponse(path, media_type="image/png")

    @app.get("/api/categories", response_model=list[BinConfiguration])
    def categories():
        return list(app.state.categories.values())

    @app.post("/api/classify", response_model=RecordView, status_code=201)
    def classify_one(file: UploadFile = File(), source: Source = Form("upload"),
                     request_id: UUID = Form(default_factory=uuid4), session: Session = Depends(database)):
        return classify(session, app.state, file.file.read(MAX_BYTES + 1), file.filename or "image", source, request_id)

    @app.post("/api/classify/batch", status_code=207)
    def classify_batch(files: list[UploadFile] = File(), request_ids: list[UUID] | None = Form(None),
                       session: Session = Depends(database)):
        if not 1 <= len(files) <= 5 or (request_ids is not None and len(request_ids) != len(files)):
            raise HTTPException(422, "Send one to five files and one request ID per file when supplying IDs.")
        results = []
        for index, file in enumerate(files):
            try:
                results.append({"record": classify(session, app.state, file.file.read(MAX_BYTES + 1),
                                                    file.filename or "image", "upload",
                                                    request_ids[index] if request_ids else uuid4())})
            except HTTPException as exc:
                results.append({"filename": file.filename, "status": exc.status_code, "error": exc.detail})
        return results

    @app.get("/api/history", response_model=HistoryPage)
    def history(session: Session = Depends(database), page: int = Query(1, ge=1), limit: int = Query(12, ge=1, le=100),
                start: date | None = None, end: date | None = None, category: Category | None = None,
                status: Status | None = None, search: str = Query("", max_length=255),
                min_confidence: float = Query(0, ge=0, le=1), max_confidence: float = Query(1, ge=0, le=1)):
        query = filtered(start, end, category, status, search, min_confidence, max_confidence)
        total = session.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
        rows = session.scalars(query.offset((page - 1) * limit).limit(limit)).all()
        return HistoryPage(items=[record_view(row) for row in rows], total=total, page=page, limit=limit)

    @app.get("/api/history/{identifier}", response_model=RecordView)
    def detail(identifier: UUID, session: Session = Depends(database)):
        return record_view(get_row(session, identifier))

    @app.get("/api/history/{identifier}/image")
    def image(identifier: UUID, session: Session = Depends(database)):
        path = app.state.uploads / get_row(session, identifier).image_name
        if not path.is_file():
            raise HTTPException(404, "Image is unavailable.")
        return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "no-store"})

    @app.patch("/api/history/{identifier}/correction", response_model=RecordView)
    def correct(identifier: UUID, correction: Correction, session: Session = Depends(database)):
        row = get_row(session, identifier)
        changed = session.execute(update(Record).where(Record.id == row.id, Record.sorting_status == "pending")
                                  .values(corrected_category=correction.category, destination=correction.category))
        if not changed.rowcount:
            raise HTTPException(409, "Corrections are available before sorting starts.")
        session.commit()
        session.refresh(row)
        return record_view(row)

    def remove_images(names):
        for name in names:
            try:
                (app.state.uploads / name).unlink(missing_ok=True)
            except OSError:
                logger.exception("Could not remove stored image")

    @app.delete("/api/history/{identifier}", status_code=204)
    def remove(identifier: UUID, session: Session = Depends(database)):
        names = session.scalars(delete(Record).where(Record.id == str(identifier)).returning(Record.image_name)).all()
        session.commit()
        if not names:
            raise HTTPException(404, "Classification record not found.")
        remove_images(names)
        return Response(status_code=204)

    @app.delete("/api/history", status_code=204)
    def clear(_: ClearRequest, session: Session = Depends(database)):
        names = session.scalars(delete(Record).returning(Record.image_name)).all()
        session.commit()
        remove_images(names)
        return Response(status_code=204)

    @app.post("/api/sorting/{identifier}/start", response_model=RecordView)
    def start_sorting(identifier: UUID, session: Session = Depends(database)):
        row = get_row(session, identifier)
        session.execute(update(Record).where(Record.id == row.id, Record.sorting_status == "pending")
                        .values(sorting_status="sorting"))
        session.commit()
        session.refresh(row)
        return record_view(row)

    @app.post("/api/sorting/{identifier}/complete", response_model=RecordView)
    def complete_sorting(identifier: UUID, session: Session = Depends(database)):
        row = get_row(session, identifier)
        session.execute(update(Record).where(Record.id == row.id, Record.sorting_status == "sorting")
                        .values(sorting_status="completed", completed_at=now()))
        session.commit()
        session.refresh(row)
        if row.sorting_status != "completed":
            raise HTTPException(409, "Start sorting before marking the item complete.")
        return record_view(row)

    @app.get("/api/analytics")
    def analytics(start: date | None = None, end: date | None = None, session: Session = Depends(database)):
        return summarize(list(session.scalars(filtered(start, end))), app.state.categories)

    @app.get("/api/bins")
    def bins(session: Session = Depends(database)):
        counts = dict(session.execute(select(Record.destination, func.count()).where(
            Record.sorting_status == "completed").group_by(Record.destination)).all())
        return [{**category, "count": counts.get(key, 0)} for key, category in app.state.categories.items()]

    @app.get("/api/export/csv")
    def csv_export(start: date | None = None, end: date | None = None, category: Category | None = None,
                   status: Status | None = None, search: str = Query("", max_length=255),
                   min_confidence: float = Query(0, ge=0, le=1), max_confidence: float = Query(1, ge=0, le=1),
                   session: Session = Depends(database)):
        data = export_csv(session.scalars(filtered(start, end, category, status, search, min_confidence, max_confidence)))
        return Response(data, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=sortvision.csv"})

    @app.get("/api/samples")
    def samples():
        return [{key: value for key, value in row.items() if key != "path"} for row in read_samples(settings.samples)]

    @app.get("/api/samples/{identifier}/image")
    def sample_image(identifier: int):
        rows = read_samples(settings.samples)
        if not 0 <= identifier < len(rows):
            raise HTTPException(404, "Sample image is unavailable.")
        return FileResponse(Path(settings.samples) / rows[identifier]["path"],
                            headers={"X-Content-Type-Options": "nosniff"})

    return app


app = create_app()
