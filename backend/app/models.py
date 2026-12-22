from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text
from .database import Base


class Depot(Base):
    __tablename__ = "depots"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    area = Column(String, nullable=False, default="Visakhapatnam")
    address = Column(String, default="")
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    operating_hours = Column(String, default="06:00-22:00")
    max_loading_vehicles = Column(Integer, default=6)
    operating_cost = Column(Float, default=0.0)
    stock_kg = Column(Float, default=25000.0)
    active = Column(Boolean, default=True)
    is_demo = Column(Boolean, default=True)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(String, primary_key=True, index=True)
    reg_number = Column(String, nullable=False)
    category = Column(String, nullable=False, default="LCV")
    depot_id = Column(String, nullable=False)
    weight_capacity_kg = Column(Float, nullable=False, default=1000.0)
    volume_capacity_m3 = Column(Float, nullable=False, default=8.0)
    cost_per_km = Column(Float, nullable=False, default=14.0)
    fixed_cost = Column(Float, nullable=False, default=450.0)
    mileage_km_per_l = Column(Float, nullable=False, default=14.0)
    fuel_type = Column(String, default="Diesel")
    driver_name = Column(String, default="Driver")
    driver_phone = Column(String, default="")
    shift_start_min = Column(Integer, default=360)   # 06:00
    shift_end_min = Column(Integer, default=1140)    # 19:00
    max_distance_km = Column(Float, default=220.0)
    max_duration_min = Column(Integer, default=600)
    available = Column(Boolean, default=True)
    is_demo = Column(Boolean, default=True)


class Shipment(Base):
    __tablename__ = "shipments"

    id = Column(String, primary_key=True, index=True)
    customer_name = Column(String, nullable=False)
    area = Column(String, default="Visakhapatnam")
    address = Column(String, default="")
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    weight_kg = Column(Float, nullable=False, default=50.0)
    volume_m3 = Column(Float, nullable=False, default=0.5)
    return_weight_kg = Column(Float, nullable=False, default=0.0)
    return_volume_m3 = Column(Float, nullable=False, default=0.0)
    packages = Column(Integer, default=1)
    priority = Column(String, default="Normal")  # Critical, High, Normal, Low
    tw_start_min = Column(Integer, default=420)  # 07:00
    tw_end_min = Column(Integer, default=1140)   # 19:00
    service_min = Column(Integer, default=12)
    preferred_depot_id = Column(String, nullable=True)
    locked = Column(Boolean, default=False)
    status = Column(String, default="Pending")
    is_demo = Column(Boolean, default=True)


class CostConfig(Base):
    __tablename__ = "cost_config"

    id = Column(Integer, primary_key=True, default=1)
    fuel_price_per_l = Column(Float, default=98.0)
    operating_days_per_month = Column(Integer, default=26)
    avg_speed_kmph = Column(Float, default=28.0)
    unassigned_penalty = Column(Float, default=50000.0)
    solver_time_limit_s = Column(Integer, default=5)


class OptimizationRun(Base):
    __tablename__ = "optimization_runs"

    id = Column(String, primary_key=True, index=True)
    label = Column(String, default="Optimization Run")
    objective_mode = Column(String, default="min_cost")
    scenario_type = Column(String, default="baseline_vs_opt")
    scenario_note = Column(String, default="")
    distance_source = Column(String, default="haversine_estimate")
    solver_status = Column(String, default="FEASIBLE")
    validation_passed = Column(Boolean, default=False)
    input_snapshot_json = Column(Text, default="{}")
    result_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)


class TruckAgent(Base):
    __tablename__ = "truck_agents"

    id = Column(String, primary_key=True, index=True)
    company_name = Column(String, nullable=False)
    owner_name = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    city = Column(String, nullable=False)
    office_address = Column(String, default="")
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    vehicle_category = Column(String, default="LCV")
    available_kg = Column(Float, default=1000.0)
    rate_per_km = Column(Float, default=18.0)
    status = Column(String, default="Idle")  # Idle | On Route | Return Empty
    corridor = Column(String, default="Vizag Local")
    is_demo = Column(Boolean, default=True)


class LoadListing(Base):
    __tablename__ = "load_listings"

    id = Column(String, primary_key=True, index=True)
    listing_type = Column(String, nullable=False)  # agent_share | buyer_bulk | sos_transfer
    title = Column(String, nullable=False)
    requester_name = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    origin_city = Column(String, nullable=False)
    dest_city = Column(String, nullable=False)
    origin_lat = Column(Float, nullable=False)
    origin_lon = Column(Float, nullable=False)
    weight_kg = Column(Float, nullable=False)
    offered_inr = Column(Float, default=0.0)
    notes = Column(String, default="")
    status = Column(String, default="Open")  # Open | Matched
    matched_agent_id = Column(String, nullable=True)
    is_demo = Column(Boolean, default=True)


class TripSettlement(Base):
    __tablename__ = "trip_settlements"

    id = Column(String, primary_key=True, index=True)
    vehicle_id = Column(String, nullable=False)
    driver_name = Column(String, nullable=False)
    delivered_count = Column(Integer, default=0)
    returned_count = Column(Integer, default=0)
    cash_due_inr = Column(Float, default=0.0)
    cash_collected_inr = Column(Float, default=0.0)
    shortage_inr = Column(Float, default=0.0)
    note = Column(String, default="")
    created_at = Column(DateTime, default=datetime.utcnow)


class RoadAlert(Base):
    __tablename__ = "road_alerts"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    area = Column(String, nullable=False)
    lat = Column(Float, default=17.728)
    lon = Column(Float, default=83.275)
    severity = Column(String, default="Medium")  # High | Medium | Low
    reported_by = Column(String, default="Driver")
    confirmations = Column(Integer, default=1)
    approved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Mechanic(Base):
    __tablename__ = "mechanics"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    area = Column(String, nullable=False)
    specialty = Column(String, default="Engine / Tyre / Breakdown")
    phone = Column(String, nullable=False)
    consent_shared = Column(Boolean, default=True)
    is_demo = Column(Boolean, default=True)
