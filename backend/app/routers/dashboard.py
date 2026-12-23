from datetime import datetime
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import extract, func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.driver import Driver
from app.models.fuel import Fuel
from app.models.maintenance import Maintenance
from app.models.trip import Trip
from app.models.user import User
from app.models.vehicle import Vehicle

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


class DashboardSummaryResponse(BaseModel):
    total_vehicles: int
    available_vehicles: int
    vehicles_in_maintenance: int
    active_trips: int
    total_drivers: int
    active_drivers: int
    maintenance_alerts: int


class TripStatItem(BaseModel):
    status: str
    count: int


class FuelExpenseItem(BaseModel):
    period: str
    total_cost: float
    total_litres: float


class RecentTripItem(BaseModel):
    id: int
    trip_code: str
    vehicle_id: int
    vehicle_model: str
    registration_number: str
    driver_id: int
    driver_name: str
    source: str
    destination: str
    start_date: datetime
    expected_arrival: datetime
    status: str


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> DashboardSummaryResponse:
    total_vehicles = db.query(func.count(Vehicle.id)).scalar() or 0
    available_vehicles = (
        db.query(func.count(Vehicle.id))
        .filter(Vehicle.status == "Available")
        .scalar()
        or 0
    )
    vehicles_in_maintenance = (
        db.query(func.count(Vehicle.id))
        .filter(Vehicle.status == "In Maintenance")
        .scalar()
        or 0
    )
    active_trips = (
        db.query(func.count(Trip.id))
        .filter(Trip.status.in_(["Scheduled", "In Transit", "Delayed"]))
        .scalar()
        or 0
    )
    total_drivers = db.query(func.count(Driver.id)).scalar() or 0
    active_drivers = (
        db.query(func.count(Driver.id))
        .filter(Driver.status != "Inactive")
        .scalar()
        or 0
    )
    maintenance_alerts = (
        db.query(func.count(Maintenance.id))
        .filter(Maintenance.status.in_(["Scheduled", "In Progress", "Overdue"]))
        .scalar()
        or 0
    )

    return DashboardSummaryResponse(
        total_vehicles=total_vehicles,
        available_vehicles=available_vehicles,
        vehicles_in_maintenance=vehicles_in_maintenance,
        active_trips=active_trips,
        total_drivers=total_drivers,
        active_drivers=active_drivers,
        maintenance_alerts=maintenance_alerts,
    )


@router.get("/trip-stats", response_model=list[TripStatItem])
def get_dashboard_trip_stats(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[TripStatItem]:
    rows = (
        db.query(Trip.status, func.count(Trip.id))
        .group_by(Trip.status)
        .order_by(Trip.status.asc())
        .all()
    )
    return [TripStatItem(status=row[0], count=row[1]) for row in rows]


@router.get("/fuel-expenses", response_model=list[FuelExpenseItem])
def get_dashboard_fuel_expenses(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[FuelExpenseItem]:
    year_col = extract("year", Fuel.date)
    month_col = extract("month", Fuel.date)

    rows = (
        db.query(
            year_col.label("yr"),
            month_col.label("mo"),
            func.coalesce(func.sum(Fuel.total_cost), 0.0).label("total_cost"),
            func.coalesce(func.sum(Fuel.quantity), 0.0).label("total_litres"),
        )
        .group_by(year_col, month_col)
        .order_by(year_col.asc(), month_col.asc())
        .all()
    )

    return [
        FuelExpenseItem(
            period=f"{int(row.yr):04d}-{int(row.mo):02d}",
            total_cost=round(float(row.total_cost), 2),
            total_litres=round(float(row.total_litres), 2),
        )
        for row in rows
        if row.yr is not None and row.mo is not None
    ]


@router.get("/recent-trips", response_model=list[RecentTripItem])
def get_dashboard_recent_trips(
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[RecentTripItem]:
    rows = (
        db.query(Trip, Vehicle, Driver)
        .join(Vehicle, Trip.vehicle_id == Vehicle.id)
        .join(Driver, Trip.driver_id == Driver.id)
        .order_by(Trip.start_date.desc(), Trip.id.desc())
        .limit(limit)
        .all()
    )

    return [
        RecentTripItem(
            id=trip.id,
            trip_code=trip.trip_code,
            vehicle_id=vehicle.id,
            vehicle_model=vehicle.model,
            registration_number=vehicle.registration_number,
            driver_id=driver.id,
            driver_name=driver.name,
            source=trip.source,
            destination=trip.destination,
            start_date=trip.start_date,
            expected_arrival=trip.expected_arrival,
            status=trip.status,
        )
        for trip, vehicle, driver in rows
    ]
