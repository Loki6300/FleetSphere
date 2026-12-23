from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.driver import Driver
from app.models.trip import Trip
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.trip import TripCreate, TripResponse, TripUpdate

router = APIRouter(prefix="/trips", tags=["Trips"])

INACTIVE_TRIP_STATUSES = {"Completed", "Cancelled"}


def _get_trip_or_404(db: Session, trip_id: int) -> Trip:
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if trip is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Trip with id {trip_id} not found",
        )
    return trip


def _validate_vehicle_and_driver(
    db: Session,
    vehicle_id: int,
    driver_id: int,
    check_eligibility: bool = True,
) -> tuple[Vehicle, Driver]:
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle with id {vehicle_id} not found",
        )
    if check_eligibility and vehicle.status == "In Maintenance":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Vehicle '{vehicle.registration_number}' is currently In Maintenance",
        )

    driver = db.query(Driver).filter(Driver.id == driver_id).first()
    if driver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Driver with id {driver_id} not found",
        )
    if check_eligibility and driver.status == "Inactive":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Driver '{driver.name}' is currently Inactive",
        )

    return vehicle, driver


def _ensure_no_overlapping_trips(
    db: Session,
    vehicle_id: int,
    driver_id: int,
    start_date: datetime,
    expected_arrival: datetime,
    trip_status: str,
    exclude_trip_id: int | None = None,
) -> None:
    if trip_status in INACTIVE_TRIP_STATUSES:
        return

    query = db.query(Trip).filter(
        Trip.status.notin_(INACTIVE_TRIP_STATUSES),
        Trip.start_date <= expected_arrival,
        Trip.expected_arrival >= start_date,
        or_(Trip.vehicle_id == vehicle_id, Trip.driver_id == driver_id),
    )
    if exclude_trip_id is not None:
        query = query.filter(Trip.id != exclude_trip_id)

    conflict = query.first()
    if conflict is not None:
        if conflict.vehicle_id == vehicle_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Vehicle is already assigned to overlapping trip '{conflict.trip_code}'",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Driver is already assigned to overlapping trip '{conflict.trip_code}'",
        )


@router.get("/", response_model=list[TripResponse])
def list_trips(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[Trip]:
    query = db.query(Trip)

    if status_filter and status_filter != "All":
        query = query.filter(Trip.status == status_filter)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Trip.trip_code.ilike(term),
                Trip.source.ilike(term),
                Trip.destination.ilike(term),
            )
        )

    return query.order_by(Trip.id.desc()).all()


@router.get("/{trip_id}", response_model=TripResponse)
def get_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> Trip:
    return _get_trip_or_404(db, trip_id)


@router.post(
    "/",
    response_model=TripResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_trip(
    payload: TripCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Trip:
    trip_code = payload.trip_code.strip().upper()
    if db.query(Trip).filter(Trip.trip_code == trip_code).first() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Trip with code '{trip_code}' already exists",
        )

    _validate_vehicle_and_driver(
        db,
        vehicle_id=payload.vehicle_id,
        driver_id=payload.driver_id,
        check_eligibility=payload.status not in INACTIVE_TRIP_STATUSES,
    )
    _ensure_no_overlapping_trips(
        db,
        vehicle_id=payload.vehicle_id,
        driver_id=payload.driver_id,
        start_date=payload.start_date,
        expected_arrival=payload.expected_arrival,
        trip_status=payload.status,
    )

    trip = Trip(
        trip_code=trip_code,
        vehicle_id=payload.vehicle_id,
        driver_id=payload.driver_id,
        source=payload.source.strip(),
        destination=payload.destination.strip(),
        start_date=payload.start_date,
        expected_arrival=payload.expected_arrival,
        status=payload.status,
        notes=payload.notes.strip() if payload.notes else None,
    )
    try:
        db.add(trip)
        db.commit()
        db.refresh(trip)
        return trip
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Trip code already exists or references invalid vehicle/driver",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create trip",
        )


@router.put("/{trip_id}", response_model=TripResponse)
def update_trip(
    trip_id: int,
    payload: TripUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Trip:
    trip = _get_trip_or_404(db, trip_id)
    if trip.status == "Cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cancelled trips cannot be modified",
        )

    updates = payload.model_dump(exclude_unset=True)

    if "trip_code" in updates and updates["trip_code"]:
        new_code = updates["trip_code"].strip().upper()
        if (
            db.query(Trip)
            .filter(Trip.trip_code == new_code, Trip.id != trip_id)
            .first()
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Trip with code '{new_code}' already exists",
            )
        updates["trip_code"] = new_code

    effective_vehicle_id = updates.get("vehicle_id", trip.vehicle_id)
    effective_driver_id = updates.get("driver_id", trip.driver_id)
    effective_start = updates.get("start_date", trip.start_date)
    effective_arrival = updates.get("expected_arrival", trip.expected_arrival)
    effective_status = updates.get("status", trip.status)

    if effective_arrival < effective_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="expected_arrival cannot be earlier than start_date",
        )

    _validate_vehicle_and_driver(
        db,
        vehicle_id=effective_vehicle_id,
        driver_id=effective_driver_id,
        check_eligibility=effective_status not in INACTIVE_TRIP_STATUSES,
    )
    _ensure_no_overlapping_trips(
        db,
        vehicle_id=effective_vehicle_id,
        driver_id=effective_driver_id,
        start_date=effective_start,
        expected_arrival=effective_arrival,
        trip_status=effective_status,
        exclude_trip_id=trip_id,
    )

    for field in ("source", "destination", "notes"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip()

    for field, value in updates.items():
        setattr(trip, field, value)

    try:
        db.commit()
        db.refresh(trip)
        return trip
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Trip code already exists or references invalid vehicle/driver",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update trip",
        )


@router.patch("/{trip_id}/cancel", response_model=TripResponse)
def cancel_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Trip:
    trip = _get_trip_or_404(db, trip_id)
    if trip.status == "Cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trip is already cancelled",
        )
    if trip.status == "Completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Completed trips cannot be cancelled",
        )

    trip.status = "Cancelled"
    try:
        db.commit()
        db.refresh(trip)
        return trip
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to cancel trip",
        )
