from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

FuelType = Literal["Diesel", "Petrol", "Electric", "Hybrid"]
VehicleStatus = Literal["Available", "On Trip", "In Maintenance"]


class VehicleBase(BaseModel):
    registration_number: str = Field(..., min_length=2, max_length=50)
    model: str = Field(..., min_length=1, max_length=120)
    vehicle_type: str = Field(..., min_length=1, max_length=60)
    fuel_type: FuelType
    capacity: float = Field(..., gt=0)
    mileage: float | None = Field(default=None, ge=0)
    status: VehicleStatus = "Available"


class VehicleCreate(VehicleBase):
    pass


class VehicleUpdate(BaseModel):
    registration_number: str | None = Field(
        default=None, min_length=2, max_length=50
    )
    model: str | None = Field(default=None, min_length=1, max_length=120)
    vehicle_type: str | None = Field(default=None, min_length=1, max_length=60)
    fuel_type: FuelType | None = None
    capacity: float | None = Field(default=None, gt=0)
    mileage: float | None = Field(default=None, ge=0)
    status: VehicleStatus | None = None


class VehicleResponse(VehicleBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
