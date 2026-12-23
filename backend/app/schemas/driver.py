from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

DriverStatus = Literal["Available", "On Trip", "Inactive"]


class DriverBase(BaseModel):
    driver_code: str = Field(..., min_length=2, max_length=30)
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=5, max_length=30)
    license_number: str = Field(..., min_length=3, max_length=60)
    license_expiry: date
    assigned_vehicle_id: int | None = Field(default=None, gt=0)
    status: DriverStatus = "Available"


class DriverCreate(DriverBase):
    pass


class DriverUpdate(BaseModel):
    driver_code: str | None = Field(default=None, min_length=2, max_length=30)
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=5, max_length=30)
    license_number: str | None = Field(default=None, min_length=3, max_length=60)
    license_expiry: date | None = None
    assigned_vehicle_id: int | None = Field(default=None, gt=0)
    status: DriverStatus | None = None


class DriverResponse(DriverBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
