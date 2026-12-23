from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.driver import Driver
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.driver import DriverCreate, DriverResponse, DriverUpdate

router = APIRouter(prefix="/drivers", tags=["Drivers"])


def _get_driver_or_404(db: Session, driver_id: int) -> Driver:
    driver = db.query(Driver).filter(Driver.id == driver_id).first()
    if driver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Driver with id {driver_id} not found",
        )
    return driver


def _validate_assigned_vehicle(
    db: Session, vehicle_id: int | None
) -> None:
    if vehicle_id is None:
        return
    vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Assigned vehicle with id {vehicle_id} not found",
        )


@router.get("/", response_model=list[DriverResponse])
def list_drivers(
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> list[Driver]:
    query = db.query(Driver)

    if status_filter and status_filter != "All":
        query = query.filter(Driver.status == status_filter)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Driver.driver_code.ilike(term),
                Driver.name.ilike(term),
                Driver.phone.ilike(term),
                Driver.license_number.ilike(term),
            )
        )

    return query.order_by(Driver.id.desc()).all()


@router.get("/{driver_id}", response_model=DriverResponse)
def get_driver(
    driver_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> Driver:
    return _get_driver_or_404(db, driver_id)


@router.post(
    "/",
    response_model=DriverResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_driver(
    payload: DriverCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Driver:
    driver_code = payload.driver_code.strip().upper()
    license_number = payload.license_number.strip().upper()

    if (
        db.query(Driver)
        .filter(Driver.driver_code == driver_code)
        .first()
        is not None
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Driver with code '{driver_code}' already exists",
        )

    if (
        db.query(Driver)
        .filter(Driver.license_number == license_number)
        .first()
        is not None
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Driver with license number '{license_number}' already exists",
        )

    _validate_assigned_vehicle(db, payload.assigned_vehicle_id)

    driver = Driver(
        driver_code=driver_code,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        license_number=license_number,
        license_expiry=payload.license_expiry,
        assigned_vehicle_id=payload.assigned_vehicle_id,
        status=payload.status,
    )
    try:
        db.add(driver)
        db.commit()
        db.refresh(driver)
        return driver
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Driver code or license number already exists",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create driver",
        )


@router.put("/{driver_id}", response_model=DriverResponse)
def update_driver(
    driver_id: int,
    payload: DriverUpdate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> Driver:
    driver = _get_driver_or_404(db, driver_id)
    updates = payload.model_dump(exclude_unset=True)

    if "driver_code" in updates and updates["driver_code"]:
        new_code = updates["driver_code"].strip().upper()
        if (
            db.query(Driver)
            .filter(Driver.driver_code == new_code, Driver.id != driver_id)
            .first()
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Driver with code '{new_code}' already exists",
            )
        updates["driver_code"] = new_code

    if "license_number" in updates and updates["license_number"]:
        new_license = updates["license_number"].strip().upper()
        if (
            db.query(Driver)
            .filter(
                Driver.license_number == new_license,
                Driver.id != driver_id,
            )
            .first()
            is not None
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Driver with license number '{new_license}' already exists",
            )
        updates["license_number"] = new_license

    if "assigned_vehicle_id" in updates:
        _validate_assigned_vehicle(db, updates["assigned_vehicle_id"])

    for field in ("name", "phone"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip()

    for field, value in updates.items():
        setattr(driver, field, value)

    try:
        db.commit()
        db.refresh(driver)
        return driver
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Driver code or license number already exists",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update driver",
        )


@router.delete("/{driver_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_driver(
    driver_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_role("admin", "dispatcher")),
) -> None:
    driver = _get_driver_or_404(db, driver_id)
    try:
        db.delete(driver)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete driver because they are referenced by existing trips",
        )
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete driver",
        )
