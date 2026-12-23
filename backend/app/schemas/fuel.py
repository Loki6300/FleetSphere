from datetime import date as DateType, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

FuelType = Literal["Diesel", "Petrol", "Electric", "Hybrid"]


class FuelBase(BaseModel):
    fuel_code: str = Field(..., min_length=2, max_length=30)
    vehicle_id: int = Field(..., gt=0)
    fuel_type: FuelType
    quantity: float = Field(..., gt=0)
    price_per_litre: float = Field(..., gt=0)
    date: DateType
    odometer: float = Field(..., ge=0)
    mileage_km_per_l: float | None = Field(default=None, gt=0)


class FuelCreate(FuelBase):
    total_cost: float | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def compute_total_cost(self) -> "FuelCreate":
        self.total_cost = round(self.quantity * self.price_per_litre, 2)
        return self


class FuelUpdate(BaseModel):
    fuel_code: str | None = Field(default=None, min_length=2, max_length=30)
    vehicle_id: int | None = Field(default=None, gt=0)
    fuel_type: FuelType | None = None
    quantity: float | None = Field(default=None, gt=0)
    price_per_litre: float | None = Field(default=None, gt=0)
    date: DateType | None = None
    odometer: float | None = Field(default=None, ge=0)
    mileage_km_per_l: float | None = Field(default=None, gt=0)


class FuelResponse(FuelBase):
    id: int
    total_cost: float
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
