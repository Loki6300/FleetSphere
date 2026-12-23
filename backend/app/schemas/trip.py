from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

TripStatus = Literal[
    "Scheduled", "In Transit", "Completed", "Delayed", "Cancelled"
]


class TripBase(BaseModel):
    trip_code: str = Field(..., min_length=2, max_length=30)
    vehicle_id: int = Field(..., gt=0)
    driver_id: int = Field(..., gt=0)
    source: str = Field(..., min_length=2, max_length=120)
    destination: str = Field(..., min_length=2, max_length=120)
    start_date: datetime
    expected_arrival: datetime
    status: TripStatus = "Scheduled"
    notes: str | None = None


class TripCreate(TripBase):
    @model_validator(mode="after")
    def validate_dates(self) -> "TripCreate":
        if self.expected_arrival < self.start_date:
            raise ValueError(
                "expected_arrival cannot be earlier than start_date"
            )
        return self


class TripUpdate(BaseModel):
    trip_code: str | None = Field(default=None, min_length=2, max_length=30)
    vehicle_id: int | None = Field(default=None, gt=0)
    driver_id: int | None = Field(default=None, gt=0)
    source: str | None = Field(default=None, min_length=2, max_length=120)
    destination: str | None = Field(default=None, min_length=2, max_length=120)
    start_date: datetime | None = None
    expected_arrival: datetime | None = None
    status: TripStatus | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def validate_dates(self) -> "TripUpdate":
        if (
            self.start_date is not None
            and self.expected_arrival is not None
            and self.expected_arrival < self.start_date
        ):
            raise ValueError(
                "expected_arrival cannot be earlier than start_date"
            )
        return self


class TripResponse(TripBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
