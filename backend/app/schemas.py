from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Category = Literal["cardboard", "glass", "metal", "paper", "plastic", "organic", "unknown"]
Source = Literal["upload", "webcam", "sample"]
Status = Literal["pending", "sorting", "completed"]


class Prediction(BaseModel):
    category: Category
    confidence: float = Field(ge=0, le=1)


class RecordView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    timestamp: str
    image_url: str
    original_filename: str
    source: Source
    predicted_category: Category
    confidence: float
    top_predictions: list[Prediction]
    destination: Category
    inference_ms: float
    model_version: str
    sorting_status: Status
    manual_review: bool
    corrected_category: Category | None
    completed_at: str | None


class HistoryPage(BaseModel):
    items: list[RecordView]
    total: int
    page: int
    limit: int


class Correction(BaseModel):
    category: Category


class BinConfiguration(BaseModel):
    id: Category
    name: str = Field(min_length=1)
    bin: str = Field(min_length=1)
    bin_id: str = Field(min_length=1)
    color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    icon: str
    description: str
    position: tuple[float, float, float]
    guidance: str
    action: str


class ClearRequest(BaseModel):
    confirm: Literal[True]
