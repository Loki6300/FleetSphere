from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.fuel import Fuel
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.fuel import FuelCreate, FuelResponse, FuelUpdate

router = APIRouter(prefix="/fuel", tags=["Fuel Management"])


def _get_fuel_or_404(db: Session, fuel_id: int) -> Fuel:
    record = db.query(Fuel).filter(Fuel.id == fuel_id).first()
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Fuel record with id {fuel_id} not found",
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


def _calculate_total_cost(quantity: float, price_per_litre: float) -> float:
    return round(quantity * price_per_litre, 2)


@router.get("/", response_model=list[FuelResponse])
def list_fuel_records(
    search: str | None = Query(default=None),
    vehicle_id: int | None = Query(default=None, gt=0),
    fuel_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[Fuel]:
    query = db.query(Fuel)

    if vehicle_id is not None:
        query = query.filter(Fuel.vehicle_id == vehicle_id)

    if fuel_type and fuel_type != "All":
        query = query.filter(Fuel.fuel_type == fuel_type)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Fuel.fuel_code.ilike(term),
                Fuel.fuel_type.ilike(term),
            )
        )

    return query.order_by(Fuel.id.desc()).all()


@router.get("/{fuel_id}", response_model=FuelResponse)
def get_fuel_record(
    fuel_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> Fuel:
    return _get_fuel_or_404(db, fuel_id)


@router.post(
    "/",
    response_model=FuelResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_fuel_record(
    payload: FuelCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Fuel:
    code = payload.fuel_code.strip().upper()
    if db.query(Fuel).filter(Fuel.fuel_code == code).first() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Fuel record with code '{code}' already exists",
        )

    _validate_vehicle_exists(db, payload.vehicle_id)

    total_cost = _calculate_total_cost(
        payload.quantity, payload.price_per_litre
    )

    record = Fuel(
        fuel_code=code,
        vehicle_id=payload.vehicle_id,
        fuel_type=payload.fuel_type,
        quantity=payload.quantity,
        price_per_litre=payload.price_per_litre,
        date=payload.date,
        odometer=payload.odometer,
        mileage_km_per_l=payload.mileage_km_per_l,
        total_cost=total_cost,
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
            detail="Fuel code already exists or references invalid vehicle",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create fuel record",
        )


@router.put("/{fuel_id}", response_model=FuelResponse)
def update_fuel_record(
    fuel_id: int,
    payload: FuelUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Fuel:
    record = _get_fuel_or_404(db, fuel_id)
    updates = payload.model_dump(exclude_unset=True)

    if "fuel_code" in updates and updates["fuel_code"]:
        new_code = updates["fuel_code"].strip().upper()
        if (
            db.query(Fuel)
            .filter(Fuel.fuel_code == new_code, Fuel.id != fuel_id)
            .first()
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Fuel record with code '{new_code}' already exists",
            )
        updates["fuel_code"] = new_code

    if "vehicle_id" in updates:
        _validate_vehicle_exists(db, updates["vehicle_id"])

    for field, value in updates.items():
        setattr(record, field, value)

    record.total_cost = _calculate_total_cost(
        record.quantity, record.price_per_litre
    )

    try:
        db.commit()
        db.refresh(record)
        return record
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Fuel code already exists or references invalid vehicle",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update fuel record",
        )


@router.delete("/{fuel_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_fuel_record(
    fuel_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> None:
    record = _get_fuel_or_404(db, fuel_id)
    try:
        db.delete(record)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete fuel record",
        )
