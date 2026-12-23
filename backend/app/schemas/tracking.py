from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class VehicleTrackingBase(BaseModel):
    vehicle_id: int = Field(..., gt=0)
    trip_id: int | None = Field(default=None, gt=0)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    speed: float | None = Field(default=None, ge=0)


class VehicleTrackingCreate(VehicleTrackingBase):
    recorded_at: datetime | None = None


class VehicleTrackingUpdate(BaseModel):
    vehicle_id: int | None = Field(default=None, gt=0)
    trip_id: int | None = Field(default=None, gt=0)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    speed: float | None = Field(default=None, ge=0)
    recorded_at: datetime | None = None


class VehicleTrackingResponse(VehicleTrackingBase):
    id: int
    recorded_at: datetime

    model_config = ConfigDict(from_attributes=True)
