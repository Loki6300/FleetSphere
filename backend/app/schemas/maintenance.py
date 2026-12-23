from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

MaintenanceStatus = Literal["Scheduled", "In Progress", "Completed", "Overdue"]


class MaintenanceBase(BaseModel):
    maintenance_code: str = Field(..., min_length=2, max_length=30)
    vehicle_id: int = Field(..., gt=0)
    service_type: str = Field(..., min_length=2, max_length=120)
    service_date: date
    next_service_date: date | None = None
    cost: float = Field(default=0.0, ge=0)
    status: MaintenanceStatus = "Scheduled"
    notes: str | None = None


class MaintenanceCreate(MaintenanceBase):
    @model_validator(mode="after")
    def validate_dates(self) -> "MaintenanceCreate":
        if (
            self.next_service_date is not None
            and self.next_service_date < self.service_date
        ):
            raise ValueError(
                "next_service_date cannot be earlier than service_date"
            )
        return self


class MaintenanceUpdate(BaseModel):
    maintenance_code: str | None = Field(
        default=None, min_length=2, max_length=30
    )
    vehicle_id: int | None = Field(default=None, gt=0)
    service_type: str | None = Field(
        default=None, min_length=2, max_length=120
    )
    service_date: date | None = None
    next_service_date: date | None = None
    cost: float | None = Field(default=None, ge=0)
    status: MaintenanceStatus | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def validate_dates(self) -> "MaintenanceUpdate":
        if (
            self.service_date is not None
            and self.next_service_date is not None
            and self.next_service_date < self.service_date
        ):
            raise ValueError(
                "next_service_date cannot be earlier than service_date"
            )
        return self


class MaintenanceResponse(MaintenanceBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
