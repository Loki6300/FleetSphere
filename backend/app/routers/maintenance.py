from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.maintenance import Maintenance
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.maintenance import (
    MaintenanceCreate,
    MaintenanceResponse,
    MaintenanceUpdate,
)

router = APIRouter(prefix="/maintenance", tags=["Maintenance"])


def _get_maintenance_or_404(
    db: Session, maintenance_id: int
) -> Maintenance:
    record = (
        db.query(Maintenance)
        .filter(Maintenance.id == maintenance_id)
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Maintenance record with id {maintenance_id} not found",
        )
    return record


def _validate_vehicle_exists(db: Session, vehicle_id: int) -> Vehicle:
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle with id {vehicle_id} not found",
        )
    return vehicle


@router.get("/", response_model=list[MaintenanceResponse])
def list_maintenance_records(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[Maintenance]:
    query = db.query(Maintenance)

    if status_filter and status_filter != "All":
        query = query.filter(Maintenance.status == status_filter)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Maintenance.maintenance_code.ilike(term),
                Maintenance.service_type.ilike(term),
                Maintenance.notes.ilike(term),
            )
        )

    return query.order_by(Maintenance.id.desc()).all()


@router.get("/{maintenance_id}", response_model=MaintenanceResponse)
def get_maintenance_record(
    maintenance_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> Maintenance:
    return _get_maintenance_or_404(db, maintenance_id)


@router.post(
    "/",
    response_model=MaintenanceResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_maintenance_record(
    payload: MaintenanceCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Maintenance:
    code = payload.maintenance_code.strip().upper()
    if (
        db.query(Maintenance)
        .filter(Maintenance.maintenance_code == code)
        .first()
        is not None
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Maintenance record with code '{code}' already exists",
        )

    _validate_vehicle_exists(db, payload.vehicle_id)

    record = Maintenance(
        maintenance_code=code,
        vehicle_id=payload.vehicle_id,
        service_type=payload.service_type.strip(),
        service_date=payload.service_date,
        next_service_date=payload.next_service_date,
        cost=payload.cost,
        status=payload.status,
        notes=payload.notes.strip() if payload.notes else None,
    )
    try:
        db.add(record)
        db.commit()
        db.refresh(record)
        return record
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Maintenance code already exists or references invalid vehicle",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create maintenance record",
        )


@router.put("/{maintenance_id}", response_model=MaintenanceResponse)
def update_maintenance_record(
    maintenance_id: int,
    payload: MaintenanceUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Maintenance:
    record = _get_maintenance_or_404(db, maintenance_id)
    updates = payload.model_dump(exclude_unset=True)

    if "maintenance_code" in updates and updates["maintenance_code"]:
        new_code = updates["maintenance_code"].strip().upper()
        if (
            db.query(Maintenance)
            .filter(
                Maintenance.maintenance_code == new_code,
                Maintenance.id != maintenance_id,
            )
            .first()
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Maintenance record with code '{new_code}' already exists",
            )
        updates["maintenance_code"] = new_code

    if "vehicle_id" in updates:
        _validate_vehicle_exists(db, updates["vehicle_id"])

    effective_service_date = updates.get("service_date", record.service_date)
    effective_next_date = updates.get(
        "next_service_date", record.next_service_date
    )
    if (
        effective_next_date is not None
        and effective_next_date < effective_service_date
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="next_service_date cannot be earlier than service_date",
        )

    for field in ("service_type", "notes"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip()

    for field, value in updates.items():
        setattr(record, field, value)

    try:
        db.commit()
        db.refresh(record)
        return record
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Maintenance code already exists or references invalid vehicle",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update maintenance record",
        )


@router.delete("/{maintenance_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_maintenance_record(
    maintenance_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> None:
    record = _get_maintenance_or_404(db, maintenance_id)
    try:
        db.delete(record)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete maintenance record",
        )
