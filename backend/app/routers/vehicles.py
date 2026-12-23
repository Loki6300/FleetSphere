from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.vehicle import VehicleCreate, VehicleResponse, VehicleUpdate

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])


def _get_vehicle_or_404(db: Session, vehicle_id: int) -> Vehicle:
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle with id {vehicle_id} not found",
        )
    return vehicle


@router.get("/", response_model=list[VehicleResponse])
def list_vehicles(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[Vehicle]:
    query = db.query(Vehicle)

    if status_filter and status_filter != "All":
        query = query.filter(Vehicle.status == status_filter)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Vehicle.registration_number.ilike(term),
                Vehicle.model.ilike(term),
                Vehicle.vehicle_type.ilike(term),
                Vehicle.fuel_type.ilike(term),
            )
        )

    return query.order_by(Vehicle.id.desc()).all()


@router.get("/{vehicle_id}", response_model=VehicleResponse)
def get_vehicle(
    vehicle_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> Vehicle:
    return _get_vehicle_or_404(db, vehicle_id)


@router.post(
    "/",
    response_model=VehicleResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_vehicle(
    payload: VehicleCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Vehicle:
    reg_no = payload.registration_number.strip().upper()
    existing = (
        db.query(Vehicle)
        .filter(Vehicle.registration_number == reg_no)
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Vehicle with registration number '{reg_no}' already exists",
        )

    vehicle = Vehicle(
        registration_number=reg_no,
        model=payload.model.strip(),
        vehicle_type=payload.vehicle_type.strip(),
        fuel_type=payload.fuel_type,
        capacity=payload.capacity,
        mileage=payload.mileage,
        status=payload.status,
    )
    try:
        db.add(vehicle)
        db.commit()
        db.refresh(vehicle)
        return vehicle
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Vehicle registration number already exists",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create vehicle",
        )


@router.put("/{vehicle_id}", response_model=VehicleResponse)
def update_vehicle(
    vehicle_id: int,
    payload: VehicleUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Vehicle:
    vehicle = _get_vehicle_or_404(db, vehicle_id)
    updates = payload.model_dump(exclude_unset=True)

    if "registration_number" in updates and updates["registration_number"]:
        new_reg = updates["registration_number"].strip().upper()
        duplicate = (
            db.query(Vehicle)
            .filter(
                Vehicle.registration_number == new_reg,
                Vehicle.id != vehicle_id,
            )
            .first()
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Vehicle with registration number '{new_reg}' already exists",
            )
        updates["registration_number"] = new_reg

    for field in ("model", "vehicle_type"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip()

    for field, value in updates.items():
        setattr(vehicle, field, value)

    try:
        db.commit()
        db.refresh(vehicle)
        return vehicle
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Vehicle registration number already exists",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update vehicle",
        )


@router.delete("/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(
    vehicle_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> None:
    vehicle = _get_vehicle_or_404(db, vehicle_id)
    try:
        db.delete(vehicle)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete vehicle because it is referenced by existing trips",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete vehicle",
        )
