from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.tracking import VehicleTracking
from app.models.trip import Trip
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.tracking import (
    VehicleTrackingCreate,
    VehicleTrackingResponse,
)

router = APIRouter(prefix="/tracking", tags=["Tracking"])


def _validate_vehicle_exists(db: Session, vehicle_id: int) -> Vehicle:
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle with id {vehicle_id} not found",
        )
    return vehicle


@router.get("/vehicles", response_model=list[VehicleTrackingResponse])
def list_vehicles_latest_tracking(
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[VehicleTracking]:
    latest_subquery = (
        db.query(
            VehicleTracking.vehicle_id,
            func.max(VehicleTracking.id).label("latest_id"),
        )
        .group_by(VehicleTracking.vehicle_id)
        .subquery()
    )

    return (
        db.query(VehicleTracking)
        .join(
            latest_subquery,
            and_(
                VehicleTracking.vehicle_id == latest_subquery.c.vehicle_id,
                VehicleTracking.id == latest_subquery.c.latest_id,
            ),
        )
        .order_by(VehicleTracking.recorded_at.desc())
        .all()
    )


@router.get(
    "/vehicles/{vehicle_id}",
    response_model=VehicleTrackingResponse,
)
def get_vehicle_latest_tracking(
    vehicle_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> VehicleTracking:
    _validate_vehicle_exists(db, vehicle_id)

    latest = (
        db.query(VehicleTracking)
        .filter(VehicleTracking.vehicle_id == vehicle_id)
        .order_by(VehicleTracking.recorded_at.desc(), VehicleTracking.id.desc())
        .first()
    )
    if latest is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No tracking logs found for vehicle {vehicle_id}",
        )
    return latest


@router.get(
    "/vehicles/{vehicle_id}/history",
    response_model=list[VehicleTrackingResponse],
)
def get_vehicle_tracking_history(
    vehicle_id: int,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[VehicleTracking]:
    _validate_vehicle_exists(db, vehicle_id)

    return (
        db.query(VehicleTracking)
        .filter(VehicleTracking.vehicle_id == vehicle_id)
        .order_by(VehicleTracking.recorded_at.desc(), VehicleTracking.id.desc())
        .limit(limit)
        .all()
    )


@router.post(
    "/logs",
    response_model=VehicleTrackingResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_tracking_log(
    payload: VehicleTrackingCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> VehicleTracking:
    _validate_vehicle_exists(db, payload.vehicle_id)

    if payload.trip_id is not None:
        trip = db.query(Trip).filter(Trip.id == payload.trip_id).first()
        if trip is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Trip with id {payload.trip_id} not found",
            )
        if trip.vehicle_id != payload.vehicle_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Trip {payload.trip_id} is not assigned to vehicle "
                    f"{payload.vehicle_id}"
                ),
            )

    log_kwargs = {
        "vehicle_id": payload.vehicle_id,
        "trip_id": payload.trip_id,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "speed": payload.speed,
    }
    if payload.recorded_at is not None:
        log_kwargs["recorded_at"] = payload.recorded_at

    record = VehicleTracking(**log_kwargs)
    try:
        db.add(record)
        db.commit()
        db.refresh(record)
        return record
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid vehicle or trip reference for tracking log",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create tracking log",
        )
