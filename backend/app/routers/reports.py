import csv
import io
from datetime import date, datetime, time
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import case, extract, func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.driver import Driver
from app.models.fuel import Fuel
from app.models.maintenance import Maintenance
from app.models.trip import Trip
from app.models.user import User
from app.models.vehicle import Vehicle
from app.routers.dashboard import (
    DashboardSummaryResponse,
    get_dashboard_summary,
)

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])


class ReportsOverviewResponse(BaseModel):
    fleet_summary: DashboardSummaryResponse
    total_trips: int
    completed_trips: int
    cancelled_trips: int
    total_fuel_expenses: float
    total_maintenance_expenses: float


class VehiclePerformanceItem(BaseModel):
    vehicle_id: int
    registration_number: str
    model: str
    status: str
    total_trips: int
    completed_trips: int


class FuelTypeBreakdownItem(BaseModel):
    fuel_type: str
    total_litres: float
    total_cost: float


class MonthlyCostItem(BaseModel):
    period: str
    total_cost: float
    record_count: int


class FuelAnalysisResponse(BaseModel):
    total_cost: float
    total_litres: float
    average_price_per_litre: float
    by_fuel_type: list[FuelTypeBreakdownItem]
    monthly_trends: list[MonthlyCostItem]


class MaintenanceStatusBreakdownItem(BaseModel):
    status: str
    count: int
    total_cost: float


class MaintenanceAnalysisResponse(BaseModel):
    total_cost: float
    total_records: int
    by_status: list[MaintenanceStatusBreakdownItem]
    monthly_trends: list[MonthlyCostItem]


def _validate_date_range(
    start_date: date | None, end_date: date | None
) -> None:
    if start_date is not None and end_date is not None and end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="end_date cannot be earlier than start_date",
        )


def _apply_trip_date_filters(
    query, start_date: date | None, end_date: date | None
):
    if start_date is not None:
        query = query.filter(
            Trip.start_date >= datetime.combine(start_date, time.min)
        )
    if end_date is not None:
        query = query.filter(
            Trip.start_date <= datetime.combine(end_date, time.max)
        )
    return query


@router.get("/overview", response_model=ReportsOverviewResponse)
def get_reports_overview(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReportsOverviewResponse:
    _validate_date_range(start_date, end_date)
    fleet_summary = get_dashboard_summary(db=db, _current_user=current_user)

    trip_query = _apply_trip_date_filters(db.query(Trip), start_date, end_date)
    total_trips = trip_query.count()
    completed_trips = trip_query.filter(Trip.status == "Completed").count()
    cancelled_trips = trip_query.filter(Trip.status == "Cancelled").count()

    fuel_query = db.query(func.coalesce(func.sum(Fuel.total_cost), 0.0))
    if start_date is not None:
        fuel_query = fuel_query.filter(Fuel.date >= start_date)
    if end_date is not None:
        fuel_query = fuel_query.filter(Fuel.date <= end_date)
    total_fuel_expenses = round(float(fuel_query.scalar() or 0.0), 2)

    mnt_query = db.query(func.coalesce(func.sum(Maintenance.cost), 0.0))
    if start_date is not None:
        mnt_query = mnt_query.filter(Maintenance.service_date >= start_date)
    if end_date is not None:
        mnt_query = mnt_query.filter(Maintenance.service_date <= end_date)
    total_maintenance_expenses = round(float(mnt_query.scalar() or 0.0), 2)

    return ReportsOverviewResponse(
        fleet_summary=fleet_summary,
        total_trips=total_trips,
        completed_trips=completed_trips,
        cancelled_trips=cancelled_trips,
        total_fuel_expenses=total_fuel_expenses,
        total_maintenance_expenses=total_maintenance_expenses,
    )


@router.get(
    "/vehicle-performance",
    response_model=list[VehiclePerformanceItem],
)
def get_vehicle_performance(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[VehiclePerformanceItem]:
    _validate_date_range(start_date, end_date)

    trip_subq = _apply_trip_date_filters(
        db.query(
            Trip.vehicle_id.label("vehicle_id"),
            func.count(Trip.id).label("total_trips"),
            func.sum(
                case((Trip.status == "Completed", 1), else_=0)
            ).label("completed_trips"),
        ),
        start_date,
        end_date,
    ).group_by(Trip.vehicle_id).subquery()

    rows = (
        db.query(
            Vehicle,
            func.coalesce(trip_subq.c.total_trips, 0).label("total_trips"),
            func.coalesce(trip_subq.c.completed_trips, 0).label(
                "completed_trips"
            ),
        )
        .outerjoin(trip_subq, Vehicle.id == trip_subq.c.vehicle_id)
        .order_by(func.coalesce(trip_subq.c.total_trips, 0).desc())
        .all()
    )

    return [
        VehiclePerformanceItem(
            vehicle_id=vehicle.id,
            registration_number=vehicle.registration_number,
            model=vehicle.model,
            status=vehicle.status,
            total_trips=int(total_trips or 0),
            completed_trips=int(completed_trips or 0),
        )
        for vehicle, total_trips, completed_trips in rows
    ]


@router.get("/fuel-analysis", response_model=FuelAnalysisResponse)
def get_fuel_analysis(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> FuelAnalysisResponse:
    _validate_date_range(start_date, end_date)

    base_filter = []
    if start_date is not None:
        base_filter.append(Fuel.date >= start_date)
    if end_date is not None:
        base_filter.append(Fuel.date <= end_date)

    totals = (
        db.query(
            func.coalesce(func.sum(Fuel.total_cost), 0.0),
            func.coalesce(func.sum(Fuel.quantity), 0.0),
        )
        .filter(*base_filter)
        .first()
    )
    total_cost = round(float(totals[0] or 0.0), 2) if totals else 0.0
    total_litres = round(float(totals[1] or 0.0), 2) if totals else 0.0
    avg_price = round(total_cost / total_litres, 2) if total_litres > 0 else 0.0

    type_rows = (
        db.query(
            Fuel.fuel_type,
            func.coalesce(func.sum(Fuel.quantity), 0.0),
            func.coalesce(func.sum(Fuel.total_cost), 0.0),
        )
        .filter(*base_filter)
        .group_by(Fuel.fuel_type)
        .order_by(Fuel.fuel_type.asc())
        .all()
    )

    year_col = extract("year", Fuel.date)
    month_col = extract("month", Fuel.date)
    month_rows = (
        db.query(
            year_col.label("yr"),
            month_col.label("mo"),
            func.coalesce(func.sum(Fuel.total_cost), 0.0).label("total_cost"),
            func.count(Fuel.id).label("record_count"),
        )
        .filter(*base_filter)
        .group_by(year_col, month_col)
        .order_by(year_col.asc(), month_col.asc())
        .all()
    )

    return FuelAnalysisResponse(
        total_cost=total_cost,
        total_litres=total_litres,
        average_price_per_litre=avg_price,
        by_fuel_type=[
            FuelTypeBreakdownItem(
                fuel_type=row[0],
                total_litres=round(float(row[1]), 2),
                total_cost=round(float(row[2]), 2),
            )
            for row in type_rows
        ],
        monthly_trends=[
            MonthlyCostItem(
                period=f"{int(row.yr):04d}-{int(row.mo):02d}",
                total_cost=round(float(row.total_cost), 2),
                record_count=int(row.record_count),
            )
            for row in month_rows
            if row.yr is not None and row.mo is not None
        ],
    )


@router.get(
    "/maintenance-analysis",
    response_model=MaintenanceAnalysisResponse,
)
def get_maintenance_analysis(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> MaintenanceAnalysisResponse:
    _validate_date_range(start_date, end_date)

    base_filter = []
    if start_date is not None:
        base_filter.append(Maintenance.service_date >= start_date)
    if end_date is not None:
        base_filter.append(Maintenance.service_date <= end_date)

    totals = (
        db.query(
            func.coalesce(func.sum(Maintenance.cost), 0.0),
            func.count(Maintenance.id),
        )
        .filter(*base_filter)
        .first()
    )
    total_cost = round(float(totals[0] or 0.0), 2) if totals else 0.0
    total_records = int(totals[1] or 0) if totals else 0

    status_rows = (
        db.query(
            Maintenance.status,
            func.count(Maintenance.id),
            func.coalesce(func.sum(Maintenance.cost), 0.0),
        )
        .filter(*base_filter)
        .group_by(Maintenance.status)
        .order_by(Maintenance.status.asc())
        .all()
    )

    year_col = extract("year", Maintenance.service_date)
    month_col = extract("month", Maintenance.service_date)
    month_rows = (
        db.query(
            year_col.label("yr"),
            month_col.label("mo"),
            func.coalesce(func.sum(Maintenance.cost), 0.0).label("total_cost"),
            func.count(Maintenance.id).label("record_count"),
        )
        .filter(*base_filter)
        .group_by(year_col, month_col)
        .order_by(year_col.asc(), month_col.asc())
        .all()
    )

    return MaintenanceAnalysisResponse(
        total_cost=total_cost,
        total_records=total_records,
        by_status=[
            MaintenanceStatusBreakdownItem(
                status=row[0],
                count=int(row[1]),
                total_cost=round(float(row[2]), 2),
            )
            for row in status_rows
        ],
        monthly_trends=[
            MonthlyCostItem(
                period=f"{int(row.yr):04d}-{int(row.mo):02d}",
                total_cost=round(float(row.total_cost), 2),
                record_count=int(row.record_count),
            )
            for row in month_rows
            if row.yr is not None and row.mo is not None
        ],
    )


@router.get("/export/csv")
def export_reports_csv(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    _validate_date_range(start_date, end_date)
    overview = get_reports_overview(
        start_date=start_date,
        end_date=end_date,
        db=db,
        current_user=current_user,
    )

    trips_query = (
        db.query(Trip, Vehicle, Driver)
        .join(Vehicle, Trip.vehicle_id == Vehicle.id)
        .join(Driver, Trip.driver_id == Driver.id)
    )
    trips_query = _apply_trip_date_filters(trips_query, start_date, end_date)
    trip_rows = trips_query.order_by(Trip.start_date.desc(), Trip.id.desc()).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["FleetSphere Report Export"])
    writer.writerow(
        [
            "Date Range",
            f"{start_date.isoformat() if start_date else 'All'} to {end_date.isoformat() if end_date else 'All'}",
        ]
    )
    writer.writerow([])
    writer.writerow(["Summary Metric", "Value"])
    writer.writerow(["Total Vehicles", overview.fleet_summary.total_vehicles])
    writer.writerow(
        ["Available Vehicles", overview.fleet_summary.available_vehicles]
    )
    writer.writerow(["Total Trips", overview.total_trips])
    writer.writerow(["Completed Trips", overview.completed_trips])
    writer.writerow(["Cancelled Trips", overview.cancelled_trips])
    writer.writerow(
        ["Total Fuel Expenses", f"{overview.total_fuel_expenses:.2f}"]
    )
    writer.writerow(
        [
            "Total Maintenance Expenses",
            f"{overview.total_maintenance_expenses:.2f}",
        ]
    )
    writer.writerow([])
    writer.writerow(
        [
            "Trip Code",
            "Vehicle",
            "Driver",
            "Source",
            "Destination",
            "Start Date",
            "Expected Arrival",
            "Status",
        ]
    )
    for trip, vehicle, driver in trip_rows:
        writer.writerow(
            [
                trip.trip_code,
                f"{vehicle.model} ({vehicle.registration_number})",
                driver.name,
                trip.source,
                trip.destination,
                trip.start_date.isoformat(),
                trip.expected_arrival.isoformat(),
                trip.status,
            ]
        )

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="fleetsphere-report.csv"'
        },
    )
