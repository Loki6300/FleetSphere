from app.schemas.driver import DriverCreate, DriverResponse, DriverUpdate
from app.schemas.fuel import FuelCreate, FuelResponse, FuelUpdate
from app.schemas.maintenance import (
    MaintenanceCreate,
    MaintenanceResponse,
    MaintenanceUpdate,
)
from app.schemas.tracking import (
    VehicleTrackingCreate,
    VehicleTrackingResponse,
    VehicleTrackingUpdate,
)
from app.schemas.trip import TripCreate, TripResponse, TripUpdate
from app.schemas.user import (
    TokenResponse,
    UserCreate,
    UserResponse,
    UserUpdate,
)
from app.schemas.vehicle import VehicleCreate, VehicleResponse, VehicleUpdate

__all__ = [
    "UserCreate",
    "UserUpdate",
    "UserResponse",
    "TokenResponse",
    "VehicleCreate",
    "VehicleUpdate",
    "VehicleResponse",
    "DriverCreate",
    "DriverUpdate",
    "DriverResponse",
    "TripCreate",
    "TripUpdate",
    "TripResponse",
    "MaintenanceCreate",
    "MaintenanceUpdate",
    "MaintenanceResponse",
    "FuelCreate",
    "FuelUpdate",
    "FuelResponse",
    "VehicleTrackingCreate",
    "VehicleTrackingUpdate",
    "VehicleTrackingResponse",
]
