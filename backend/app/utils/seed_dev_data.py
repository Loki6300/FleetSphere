"""Idempotent development-only seed script for FleetSphere.

Run from the backend directory:
    .\\venv\\Scripts\\python.exe -m app.utils.seed_dev_data
"""

from datetime import date, datetime, timedelta, timezone
import os
import sys

from dotenv import load_dotenv
from sqlalchemy import text

from app.core.config import ENV_FILE_PATH, settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    Driver,
    Fuel,
    Maintenance,
    Trip,
    User,
    Vehicle,
    VehicleTracking,
)

EXPECTED_DB_NAME = "fleetsphere_db"


def _require_dev_environment(db) -> None:
    if settings.APP_ENV.strip().lower() != "development":
        raise RuntimeError(
            f"Refusing to seed when APP_ENV={settings.APP_ENV!r}. "
            "Set APP_ENV=development for local seeding."
        )

    current_db = db.execute(text("SELECT DATABASE()")).scalar()
    if current_db != EXPECTED_DB_NAME:
        raise RuntimeError(
            f"Refusing to seed unexpected database {current_db!r}; "
            f"expected {EXPECTED_DB_NAME!r}."
        )


def _get_seed_password(env_key: str) -> str:
    value = os.getenv(env_key, "").strip()
    if not value or value.startswith("REPLACE_WITH_"):
        raise RuntimeError(
            f"Missing {env_key} in {ENV_FILE_PATH}. "
            "Configure development seed passwords in backend/.env before seeding."
        )
    return value


def _seed_users(db) -> dict[str, User]:
    accounts = [
        {
            "full_name": "Aarav Sharma",
            "email": "admin@fleetsphere.com",
            "role": "admin",
            "password": _get_seed_password("SEED_ADMIN_PASSWORD"),
        },
        {
            "full_name": "Priya Nair",
            "email": "dispatcher@fleetsphere.com",
            "role": "dispatcher",
            "password": _get_seed_password("SEED_DISPATCHER_PASSWORD"),
        },
        {
            "full_name": "Rohan Verma",
            "email": "viewer@fleetsphere.com",
            "role": "viewer",
            "password": _get_seed_password("SEED_VIEWER_PASSWORD"),
        },
    ]

    result: dict[str, User] = {}
    for item in accounts:
        existing = db.query(User).filter(User.email == item["email"]).first()
        if existing is not None:
            result[item["email"]] = existing
            continue
        user = User(
            full_name=item["full_name"],
            email=item["email"],
            hashed_password=hash_password(item["password"]),
            role=item["role"],
            is_active=True,
        )
        db.add(user)
        db.flush()
        result[item["email"]] = user
    return result


def _seed_vehicles(db) -> dict[str, Vehicle]:
    vehicles_data = [
        {
            "registration_number": "KA-01-AB-1001",
            "model": "Tata Prima 5530.S",
            "vehicle_type": "Heavy Truck",
            "fuel_type": "Diesel",
            "capacity": 28.0,
            "mileage": 4.2,
            "status": "On Trip",
        },
        {
            "registration_number": "MH-12-CD-2002",
            "model": "Ashok Leyland Dost+",
            "vehicle_type": "Light Commercial",
            "fuel_type": "Diesel",
            "capacity": 1.5,
            "mileage": 16.5,
            "status": "Available",
        },
        {
            "registration_number": "DL-03-EF-3003",
            "model": "BharatBenz 1617R",
            "vehicle_type": "Medium Truck",
            "fuel_type": "Diesel",
            "capacity": 10.5,
            "mileage": 6.8,
            "status": "On Trip",
        },
        {
            "registration_number": "TN-09-GH-4004",
            "model": "Eicher Pro 2049",
            "vehicle_type": "Mini Truck",
            "fuel_type": "Electric",
            "capacity": 2.5,
            "mileage": 14.0,
            "status": "In Maintenance",
        },
        {
            "registration_number": "GJ-01-JK-5005",
            "model": "Mahindra Bolero Pik-Up",
            "vehicle_type": "Pickup",
            "fuel_type": "Diesel",
            "capacity": 1.7,
            "mileage": 15.2,
            "status": "Available",
        },
    ]

    result: dict[str, Vehicle] = {}
    for item in vehicles_data:
        existing = (
            db.query(Vehicle)
            .filter(Vehicle.registration_number == item["registration_number"])
            .first()
        )
        if existing is not None:
            result[item["registration_number"]] = existing
            continue
        vehicle = Vehicle(**item)
        db.add(vehicle)
        db.flush()
        result[item["registration_number"]] = vehicle
    return result


def _seed_drivers(db, vehicles: dict[str, Vehicle]) -> dict[str, Driver]:
    today = date.today()
    drivers_data = [
        {
            "driver_code": "DRV-101",
            "name": "Vikram Singh",
            "phone": "+91-9876501001",
            "license_number": "KA0120200011001",
            "license_expiry": today + timedelta(days=420),
            "assigned_vehicle_id": vehicles["KA-01-AB-1001"].id,
            "status": "On Trip",
        },
        {
            "driver_code": "DRV-102",
            "name": "Suresh Patil",
            "phone": "+91-9876501002",
            "license_number": "MH1220190022002",
            "license_expiry": today + timedelta(days=18),  # Expiring soon
            "assigned_vehicle_id": vehicles["MH-12-CD-2002"].id,
            "status": "Available",
        },
        {
            "driver_code": "DRV-103",
            "name": "Manoj Kumar",
            "phone": "+91-9876501003",
            "license_number": "DL0320210033003",
            "license_expiry": today + timedelta(days=540),
            "assigned_vehicle_id": vehicles["DL-03-EF-3003"].id,
            "status": "On Trip",
        },
        {
            "driver_code": "DRV-104",
            "name": "Karthik Raj",
            "phone": "+91-9876501004",
            "license_number": "TN0920200044004",
            "license_expiry": today + timedelta(days=310),
            "assigned_vehicle_id": vehicles["TN-09-GH-4004"].id,
            "status": "Available",
        },
        {
            "driver_code": "DRV-105",
            "name": "Deepak Patel",
            "phone": "+91-9876501005",
            "license_number": "GJ0120180055005",
            "license_expiry": today + timedelta(days=190),
            "assigned_vehicle_id": vehicles["GJ-01-JK-5005"].id,
            "status": "Inactive",
        },
    ]

    result: dict[str, Driver] = {}
    for item in drivers_data:
        existing = (
            db.query(Driver)
            .filter(Driver.driver_code == item["driver_code"])
            .first()
        )
        if existing is not None:
            result[item["driver_code"]] = existing
            continue
        driver = Driver(**item)
        db.add(driver)
        db.flush()
        result[item["driver_code"]] = driver
    return result


def _seed_trips(
    db,
    vehicles: dict[str, Vehicle],
    drivers: dict[str, Driver],
) -> dict[str, Trip]:
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    trips_data = [
        {
            "trip_code": "TRP-1001",
            "vehicle_id": vehicles["KA-01-AB-1001"].id,
            "driver_id": drivers["DRV-101"].id,
            "source": "Bengaluru, KA",
            "destination": "Chennai, TN",
            "start_date": now - timedelta(hours=6),
            "expected_arrival": now + timedelta(hours=3),
            "status": "In Transit",
            "notes": "Electronics cargo along NH48.",
        },
        {
            "trip_code": "TRP-1002",
            "vehicle_id": vehicles["DL-03-EF-3003"].id,
            "driver_id": drivers["DRV-103"].id,
            "source": "Delhi, DL",
            "destination": "Jaipur, RJ",
            "start_date": now - timedelta(hours=8),
            "expected_arrival": now - timedelta(hours=1),
            "status": "Delayed",
            "notes": "Highway congestion near Gurugram toll.",
        },
        {
            "trip_code": "TRP-1003",
            "vehicle_id": vehicles["MH-12-CD-2002"].id,
            "driver_id": drivers["DRV-102"].id,
            "source": "Mumbai, MH",
            "destination": "Pune, MH",
            "start_date": now - timedelta(days=5),
            "expected_arrival": now - timedelta(days=5) + timedelta(hours=4),
            "status": "Completed",
            "notes": "Delivered ahead of schedule.",
        },
        {
            "trip_code": "TRP-1004",
            "vehicle_id": vehicles["GJ-01-JK-5005"].id,
            "driver_id": drivers["DRV-104"].id,
            "source": "Ahmedabad, GJ",
            "destination": "Surat, GJ",
            "start_date": now - timedelta(days=12),
            "expected_arrival": now - timedelta(days=12) + timedelta(hours=5),
            "status": "Completed",
            "notes": "Textile consignment.",
        },
        {
            "trip_code": "TRP-1005",
            "vehicle_id": vehicles["MH-12-CD-2002"].id,
            "driver_id": drivers["DRV-102"].id,
            "source": "Pune, MH",
            "destination": "Nashik, MH",
            "start_date": now + timedelta(days=1),
            "expected_arrival": now + timedelta(days=1, hours=5),
            "status": "Scheduled",
            "notes": "Morning cold-chain dispatch.",
        },
    ]

    result: dict[str, Trip] = {}
    for item in trips_data:
        existing = (
            db.query(Trip).filter(Trip.trip_code == item["trip_code"]).first()
        )
        if existing is not None:
            result[item["trip_code"]] = existing
            continue
        trip = Trip(**item)
        db.add(trip)
        db.flush()
        result[item["trip_code"]] = trip
    return result


def _seed_maintenance(db, vehicles: dict[str, Vehicle]) -> None:
    today = date.today()
    records = [
        {
            "maintenance_code": "MNT-1001",
            "vehicle_id": vehicles["TN-09-GH-4004"].id,
            "service_type": "Engine Overhaul & CNG Valve Check",
            "service_date": today - timedelta(days=1),
            "next_service_date": today + timedelta(days=90),
            "cost": 18500.0,
            "status": "In Progress",
            "notes": "Vehicle currently in service bay.",
        },
        {
            "maintenance_code": "MNT-1002",
            "vehicle_id": vehicles["KA-01-AB-1001"].id,
            "service_type": "Brake Pad & Tire Alignment",
            "service_date": today + timedelta(days=5),
            "next_service_date": today + timedelta(days=95),
            "cost": 7200.0,
            "status": "Scheduled",
            "notes": "Scheduled after Chennai return trip.",
        },
        {
            "maintenance_code": "MNT-1003",
            "vehicle_id": vehicles["DL-03-EF-3003"].id,
            "service_type": "Periodic Oil & Filter Service",
            "service_date": today - timedelta(days=10),
            "next_service_date": today - timedelta(days=2),
            "cost": 4600.0,
            "status": "Overdue",
            "notes": "Follow-up inspection overdue.",
        },
    ]

    for item in records:
        exists = (
            db.query(Maintenance)
            .filter(Maintenance.maintenance_code == item["maintenance_code"])
            .first()
        )
        if exists is None:
            db.add(Maintenance(**item))


def _seed_fuel(db, vehicles: dict[str, Vehicle]) -> None:
    today = date.today()
    records = [
        {
            "fuel_code": "FUEL-1001",
            "vehicle_id": vehicles["KA-01-AB-1001"].id,
            "fuel_type": "Diesel",
            "quantity": 120.0,
            "price_per_litre": 90.5,
            "date": today - timedelta(days=1),
            "odometer": 84210.0,
            "mileage_km_per_l": 4.2,
        },
        {
            "fuel_code": "FUEL-1002",
            "vehicle_id": vehicles["MH-12-CD-2002"].id,
            "fuel_type": "Diesel",
            "quantity": 45.0,
            "price_per_litre": 91.2,
            "date": today - timedelta(days=4),
            "odometer": 41350.0,
            "mileage_km_per_l": 16.4,
        },
        {
            "fuel_code": "FUEL-1003",
            "vehicle_id": vehicles["DL-03-EF-3003"].id,
            "fuel_type": "Diesel",
            "quantity": 85.0,
            "price_per_litre": 89.8,
            "date": today - timedelta(days=2),
            "odometer": 62900.0,
            "mileage_km_per_l": 6.7,
        },
        {
            "fuel_code": "FUEL-1004",
            "vehicle_id": vehicles["TN-09-GH-4004"].id,
            "fuel_type": "Electric",
            "quantity": 32.0,
            "price_per_litre": 76.5,
            "date": today - timedelta(days=15),
            "odometer": 28400.0,
            "mileage_km_per_l": 14.1,
        },
        {
            "fuel_code": "FUEL-1005",
            "vehicle_id": vehicles["GJ-01-JK-5005"].id,
            "fuel_type": "Diesel",
            "quantity": 40.0,
            "price_per_litre": 90.0,
            "date": today - timedelta(days=20),
            "odometer": 35120.0,
            "mileage_km_per_l": 15.0,
        },
    ]

    for item in records:
        exists = (
            db.query(Fuel).filter(Fuel.fuel_code == item["fuel_code"]).first()
        )
        if exists is None:
            total_cost = round(item["quantity"] * item["price_per_litre"], 2)
            db.add(Fuel(**item, total_cost=total_cost))


def _seed_tracking(
    db,
    vehicles: dict[str, Vehicle],
    trips: dict[str, Trip],
) -> None:
    base_time = datetime(2026, 12, 23, 8, 0, 0, tzinfo=timezone.utc)
    logs = [
        {
            "vehicle_id": vehicles["KA-01-AB-1001"].id,
            "trip_id": trips["TRP-1001"].id,
            "latitude": 12.9716,
            "longitude": 77.5946,
            "speed": 62.0,
            "recorded_at": base_time,
        },
        {
            "vehicle_id": vehicles["KA-01-AB-1001"].id,
            "trip_id": trips["TRP-1001"].id,
            "latitude": 12.9165,
            "longitude": 79.1325,
            "speed": 68.5,
            "recorded_at": base_time + timedelta(hours=2),
        },
        {
            "vehicle_id": vehicles["DL-03-EF-3003"].id,
            "trip_id": trips["TRP-1002"].id,
            "latitude": 28.4595,
            "longitude": 77.0266,
            "speed": 18.0,
            "recorded_at": base_time + timedelta(minutes=30),
        },
        {
            "vehicle_id": vehicles["DL-03-EF-3003"].id,
            "trip_id": trips["TRP-1002"].id,
            "latitude": 27.9912,
            "longitude": 76.6211,
            "speed": 24.5,
            "recorded_at": base_time + timedelta(hours=1, minutes=30),
        },
        {
            "vehicle_id": vehicles["MH-12-CD-2002"].id,
            "trip_id": trips["TRP-1003"].id,
            "latitude": 18.5204,
            "longitude": 73.8567,
            "speed": 0.0,
            "recorded_at": base_time + timedelta(minutes=15),
        },
        {
            "vehicle_id": vehicles["GJ-01-JK-5005"].id,
            "trip_id": trips["TRP-1004"].id,
            "latitude": 23.0225,
            "longitude": 72.5714,
            "speed": 0.0,
            "recorded_at": base_time + timedelta(minutes=45),
        },
    ]

    for item in logs:
        exists = (
            db.query(VehicleTracking)
            .filter(
                VehicleTracking.vehicle_id == item["vehicle_id"],
                VehicleTracking.recorded_at == item["recorded_at"],
            )
            .first()
        )
        if exists is None:
            db.add(VehicleTracking(**item))


def seed_all() -> dict[str, int]:
    load_dotenv(ENV_FILE_PATH)
    db = SessionLocal()
    try:
        _require_dev_environment(db)
        _seed_users(db)
        vehicles = _seed_vehicles(db)
        drivers = _seed_drivers(db, vehicles)
        trips = _seed_trips(db, vehicles, drivers)
        _seed_maintenance(db, vehicles)
        _seed_fuel(db, vehicles)
        _seed_tracking(db, vehicles, trips)
        db.commit()

        return {
            "users": db.query(User).count(),
            "vehicles": db.query(Vehicle).count(),
            "drivers": db.query(Driver).count(),
            "trips": db.query(Trip).count(),
            "maintenance_records": db.query(Maintenance).count(),
            "fuel_records": db.query(Fuel).count(),
            "vehicle_tracking": db.query(VehicleTracking).count(),
        }
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    try:
        counts = seed_all()
    except Exception as exc:
        print(f"Seed failed: {exc}", file=sys.stderr)
        sys.exit(1)
    print("Seed completed successfully. Current table counts:")
    for table_name, count in counts.items():
        print(f"  {table_name}: {count}")
