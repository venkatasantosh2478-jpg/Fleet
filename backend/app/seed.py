from sqlalchemy.orm import Session
from .models import CostConfig, Depot, LoadListing, Shipment, TruckAgent, Vehicle


# Explicitly fictional SAMPLE / DEMO DATA for Visakhapatnam (Vizag) distribution network.
DEMO_DEPOTS = [
    {
        "id": "DEP-AUTO",
        "name": "Autonagar Central Hub",
        "area": "Autonagar",
        "address": "Auto Nagar Industrial Estate, Vizag (SAMPLE)",
        "lat": 17.7041,
        "lon": 83.2089,
        "operating_hours": "06:00-22:00",
        "max_loading_vehicles": 6,
        "operating_cost": 1200.0,
    },
    {
        "id": "DEP-MADH",
        "name": "Madhurawada North Hub",
        "area": "Madhurawada",
        "address": "NH-16 Logistics Yard, Madhurawada (SAMPLE)",
        "lat": 17.8044,
        "lon": 83.3526,
        "operating_hours": "06:00-21:00",
        "max_loading_vehicles": 4,
        "operating_cost": 900.0,
    },
    {
        "id": "DEP-GAJU",
        "name": "Gajuwaka South Depot",
        "area": "Gajuwaka",
        "address": "Old Gajuwaka Industrial Road, Vizag (SAMPLE)",
        "lat": 17.6868,
        "lon": 83.2185,
        "operating_hours": "06:00-22:00",
        "max_loading_vehicles": 5,
        "operating_cost": 950.0,
    },
]

DEMO_VEHICLES = [
    {"id": "V-01", "reg_number": "AP39-TR-1001", "category": "LCV", "depot_id": "DEP-AUTO", "weight_capacity_kg": 1200, "volume_capacity_m3": 8.5, "cost_per_km": 15.0, "fixed_cost": 550, "mileage_km_per_l": 12.0, "fuel_type": "Diesel", "driver_name": "Ramesh Naidu", "driver_phone": "9848001001"},
    {"id": "V-02", "reg_number": "AP39-TR-1002", "category": "Mini Truck", "depot_id": "DEP-AUTO", "weight_capacity_kg": 800, "volume_capacity_m3": 5.5, "cost_per_km": 12.0, "fixed_cost": 400, "mileage_km_per_l": 15.0, "fuel_type": "Diesel", "driver_name": "Srinivas Rao", "driver_phone": "9848001002"},
    {"id": "V-03", "reg_number": "AP39-TR-1003", "category": "Three-Wheeler", "depot_id": "DEP-AUTO", "weight_capacity_kg": 500, "volume_capacity_m3": 3.5, "cost_per_km": 8.5, "fixed_cost": 260, "mileage_km_per_l": 24.0, "fuel_type": "CNG", "driver_name": "Venkatesh K", "driver_phone": "9848001003"},
    {"id": "V-04", "reg_number": "AP39-TR-2001", "category": "LCV", "depot_id": "DEP-MADH", "weight_capacity_kg": 1100, "volume_capacity_m3": 8.0, "cost_per_km": 14.5, "fixed_cost": 520, "mileage_km_per_l": 12.5, "fuel_type": "Diesel", "driver_name": "Mahesh Reddy", "driver_phone": "9848002001"},
    {"id": "V-05", "reg_number": "AP39-TR-2002", "category": "Mini Truck", "depot_id": "DEP-MADH", "weight_capacity_kg": 750, "volume_capacity_m3": 5.0, "cost_per_km": 11.5, "fixed_cost": 380, "mileage_km_per_l": 15.5, "fuel_type": "Diesel", "driver_name": "Kiran Kumar", "driver_phone": "9848002002"},
    {"id": "V-06", "reg_number": "AP39-TR-2003", "category": "Three-Wheeler", "depot_id": "DEP-MADH", "weight_capacity_kg": 450, "volume_capacity_m3": 3.2, "cost_per_km": 8.0, "fixed_cost": 240, "mileage_km_per_l": 26.0, "fuel_type": "EV", "driver_name": "Prasad M", "driver_phone": "9848002003"},
    {"id": "V-07", "reg_number": "AP39-TR-3001", "category": "Heavy Truck", "depot_id": "DEP-GAJU", "weight_capacity_kg": 1800, "volume_capacity_m3": 12.0, "cost_per_km": 18.0, "fixed_cost": 700, "mileage_km_per_l": 9.5, "fuel_type": "Diesel", "driver_name": "Suresh Babu", "driver_phone": "9848003001"},
    {"id": "V-08", "reg_number": "AP39-TR-3002", "category": "Mini Truck", "depot_id": "DEP-GAJU", "weight_capacity_kg": 800, "volume_capacity_m3": 5.5, "cost_per_km": 12.0, "fixed_cost": 400, "mileage_km_per_l": 15.0, "fuel_type": "Diesel", "driver_name": "Lakshmi Narayana", "driver_phone": "9848003002"},
    {"id": "V-09", "reg_number": "AP39-TR-3003", "category": "Two-Wheeler", "depot_id": "DEP-GAJU", "weight_capacity_kg": 120, "volume_capacity_m3": 0.9, "cost_per_km": 4.5, "fixed_cost": 150, "mileage_km_per_l": 45.0, "fuel_type": "EV", "driver_name": "Arjun V", "driver_phone": "9848003003"},
]

DEMO_SHIPMENTS = [
    ("SH-101", "MVP Mart Superstore (SAMPLE)", "MVP Colony", 17.7416, 83.3385, 220, 1.4, 8, "High", 480, 720),
    ("SH-102", "Rushikonda Fresh Hub (SAMPLE)", "Rushikonda", 17.7825, 83.3851, 180, 1.2, 6, "Normal", 540, 840),
    ("SH-103", "Dwaraka Pharma Depot (SAMPLE)", "Dwaraka Nagar", 17.7294, 83.3095, 95, 0.7, 5, "Critical", 450, 660),
    ("SH-104", "Seethammadhara Retail (SAMPLE)", "Seethammadhara", 17.7440, 83.3106, 160, 1.0, 6, "Normal", 510, 900),
    ("SH-105", "Siripuram Grocers (SAMPLE)", "Siripuram", 17.7222, 83.3198, 210, 1.3, 7, "High", 480, 780),
    ("SH-106", "Jagadamba Wholesale (SAMPLE)", "Jagadamba", 17.7115, 83.3019, 280, 1.8, 10, "High", 480, 750),
    ("SH-107", "Maddilapalem Traders (SAMPLE)", "Maddilapalem", 17.7379, 83.3227, 175, 1.1, 6, "Normal", 540, 960),
    ("SH-108", "Gajuwaka Hypermarket (SAMPLE)", "Gajuwaka", 17.6852, 83.2102, 340, 2.2, 12, "Critical", 480, 720),
    ("SH-109", "Kurmannapalem Supply (SAMPLE)", "Kurmannapalem", 17.6838, 83.1704, 260, 1.6, 9, "Normal", 540, 900),
    ("SH-110", "NAD Junction Stores (SAMPLE)", "NAD Junction", 17.7475, 83.2351, 210, 1.4, 7, "Normal", 510, 870),
    ("SH-111", "Gopalapatnam Market (SAMPLE)", "Gopalapatnam", 17.7524, 83.2259, 190, 1.2, 6, "Normal", 540, 960),
    ("SH-112", "Pendurthi Agro Depot (SAMPLE)", "Pendurthi", 17.8130, 83.2044, 310, 2.0, 11, "High", 540, 900),
    ("SH-113", "Simhachalam Needs (SAMPLE)", "Simhachalam", 17.7676, 83.2498, 150, 1.0, 5, "Low", 600, 1080),
    ("SH-114", "PM Palem Mini Mart (SAMPLE)", "PM Palem", 17.8190, 83.3563, 220, 1.4, 8, "Normal", 510, 840),
    ("SH-115", "Kommadi Provision Hub (SAMPLE)", "Kommadi", 17.8286, 83.3474, 200, 1.3, 7, "High", 480, 780),
    ("SH-116", "Bheemili Coastal Store (SAMPLE)", "Bheemili", 17.8899, 83.4508, 240, 1.5, 8, "Normal", 540, 960),
    ("SH-117", "Yendada Cold Point (SAMPLE)", "Yendada", 17.7751, 83.3638, 165, 1.1, 5, "Critical", 450, 690),
    ("SH-118", "Lawsons Bay Bakery (SAMPLE)", "Lawsons Bay", 17.7305, 83.3418, 110, 0.8, 4, "High", 480, 720),
    ("SH-119", "Steel Plant Sector 4 (SAMPLE)", "Steel Plant", 17.6489, 83.1731, 350, 2.4, 14, "Normal", 540, 960),
    ("SH-120", "Sheelanagar Logistics (SAMPLE)", "Sheelanagar", 17.7219, 83.1955, 290, 1.9, 10, "High", 480, 780),
    ("SH-121", "Kancharapalem Retail (SAMPLE)", "Kancharapalem", 17.7254, 83.2713, 185, 1.2, 7, "Normal", 510, 900),
    ("SH-122", "Akkayyapalem Bazaar (SAMPLE)", "Akkayyapalem", 17.7359, 83.2981, 140, 0.9, 5, "Normal", 540, 960),
    ("SH-123", "HB Colony Daily Mart (SAMPLE)", "HB Colony", 17.7429, 83.3292, 130, 0.8, 4, "Low", 600, 1080),
    ("SH-124", "Malkapuram Traders (SAMPLE)", "Malkapuram", 17.6897, 83.2498, 225, 1.5, 8, "Normal", 540, 960),
    ("SH-125", "Scindia Harbor Point (SAMPLE)", "Scindia", 17.6948, 83.2689, 195, 1.3, 6, "High", 510, 840),
    ("SH-126", "Beach Road Cafe Hub (SAMPLE)", "RK Beach", 17.7143, 83.3236, 90, 0.6, 4, "Critical", 480, 720),
    ("SH-127", "Anakapalle Main Bazaar (SAMPLE)", "Anakapalle", 17.6913, 83.0039, 320, 2.1, 11, "High", 540, 960),
    ("SH-128", "Parawada Pharma Zone (SAMPLE)", "Parawada", 17.6520, 83.0819, 270, 1.8, 9, "Critical", 480, 780),
]


def seed_demo_data(db: Session, reset: bool = False) -> dict:
    if reset:
        db.query(Shipment).delete()
        db.query(Vehicle).delete()
        db.query(Depot).delete()
        db.query(CostConfig).delete()
        db.commit()

    if not db.query(CostConfig).first():
        db.add(CostConfig(id=1, fuel_price_per_l=98.0, operating_days_per_month=26, avg_speed_kmph=28.0, unassigned_penalty=50000.0, solver_time_limit_s=5))

    if db.query(Depot).count() == 0:
        for d in DEMO_DEPOTS:
            db.add(Depot(**d, is_demo=True))

    if db.query(Vehicle).count() == 0:
        for v in DEMO_VEHICLES:
            db.add(Vehicle(**v, is_demo=True))

    if db.query(Shipment).count() == 0:
        for row in DEMO_SHIPMENTS:
            sid, cname, area, lat, lon, wt, vol, pkgs, prio, tws, twe = row
            db.add(
                Shipment(
                    id=sid,
                    customer_name=cname,
                    area=area,
                    address=f"{area}, Visakhapatnam (SAMPLE)",
                    lat=lat,
                    lon=lon,
                    weight_kg=float(wt),
                    volume_m3=float(vol),
                    packages=pkgs,
                    priority=prio,
                    tw_start_min=tws,
                    tw_end_min=twe,
                    service_min=12,
                    status="Pending",
                    is_demo=True,
                )
            )

    db.commit()
    return {
        "depots": db.query(Depot).count(),
        "vehicles": db.query(Vehicle).count(),
        "shipments": db.query(Shipment).count(),
    }


DEMO_AGENTS = [
    {"id": "AG-01", "company_name": "Kalinga Express Logistics (SAMPLE)", "owner_name": "B. Mohanty", "phone": "9861001101", "city": "Berhampur (Odisha)", "office_address": "NH-16 Transport Nagar, Berhampur", "lat": 19.3150, "lon": 84.7941, "vehicle_category": "Heavy Truck", "available_kg": 2500, "rate_per_km": 22, "status": "Return Empty", "corridor": "Odisha → Vizag"},
    {"id": "AG-02", "company_name": "Coastal Freight Movers (SAMPLE)", "owner_name": "R. Patnaik", "phone": "9437002202", "city": "Srikakulam", "office_address": "Bypass Road, Srikakulam", "lat": 18.2949, "lon": 83.8938, "vehicle_category": "LCV", "available_kg": 1200, "rate_per_km": 16, "status": "Idle", "corridor": "Srikakulam ↔ Vizag"},
    {"id": "AG-03", "company_name": "Sri Sai Transport Agency (SAMPLE)", "owner_name": "K. Subba Rao", "phone": "9848003303", "city": "Autonagar, Vizag", "office_address": "Block B, Autonagar, Visakhapatnam", "lat": 17.7065, "lon": 83.2140, "vehicle_category": "Mini Truck", "available_kg": 800, "rate_per_km": 13, "status": "Idle", "corridor": "Vizag Local / Anakapalle"},
    {"id": "AG-04", "company_name": "Vizag Steel City Cargo (SAMPLE)", "owner_name": "P. Venkatesh", "phone": "9949004404", "city": "Gajuwaka, Vizag", "office_address": "Old Gajuwaka Main Rd, Vizag", "lat": 17.6880, "lon": 83.2160, "vehicle_category": "Heavy Truck", "available_kg": 1800, "rate_per_km": 19, "status": "On Route", "corridor": "Vizag ↔ Rajahmundry"},
    {"id": "AG-05", "company_name": "Madhurawada QuickHaul (SAMPLE)", "owner_name": "M. Srinivas", "phone": "9701005505", "city": "Madhurawada, Vizag", "office_address": "NH-16 Service Rd, PM Palem", "lat": 17.8120, "lon": 83.3540, "vehicle_category": "LCV", "available_kg": 1000, "rate_per_km": 15, "status": "Idle", "corridor": "Vizag ↔ Vizianagaram"},
    {"id": "AG-06", "company_name": "Godavari Link Carriers (SAMPLE)", "owner_name": "T. Prasad", "phone": "9849006606", "city": "Anakapalle", "office_address": "NH-16 Highway Yard, Anakapalle", "lat": 17.6920, "lon": 83.0055, "vehicle_category": "Mini Truck", "available_kg": 900, "rate_per_km": 14, "status": "Return Empty", "corridor": "Anakapalle → Vizag"},
]

DEMO_LISTINGS = [
    {"id": "LD-01", "listing_type": "agent_share", "title": "Odisha → Vizag Return Load Share (SAMPLE)", "requester_name": "Kalinga Express (B. Mohanty)", "phone": "9861001101", "origin_city": "Berhampur (Odisha)", "dest_city": "Autonagar, Vizag", "origin_lat": 19.3150, "origin_lon": 84.7941, "weight_kg": 1400, "offered_inr": 6500, "notes": "Truck dropped load in Odisha; 2.5T space free returning to Vizag.", "status": "Open"},
    {"id": "LD-02", "listing_type": "buyer_bulk", "title": "Marriage Catering Vessels & Provisions (SAMPLE)", "requester_name": "Lakshmi Grand Catering", "phone": "9848011223", "origin_city": "Dwaraka Nagar, Vizag", "dest_city": "Rushikonda Convention Hall", "origin_lat": 17.7294, "origin_lon": 83.3095, "weight_kg": 650, "offered_inr": 2200, "notes": "Need clean covered mini-truck for evening wedding kitchen prep.", "status": "Open"},
    {"id": "LD-03", "listing_type": "buyer_bulk", "title": "Hotel Bulk Vegetables & Rice Sack Drop (SAMPLE)", "requester_name": "Bayview Hotel Kitchen", "phone": "9949012345", "origin_city": "Gajuwaka Market", "dest_city": "RK Beach Road, Vizag", "origin_lat": 17.6852, "origin_lon": 83.2102, "weight_kg": 480, "offered_inr": 1500, "notes": "Morning 6:30 AM kitchen delivery required.", "status": "Open"},
]


def seed_marketplace_data(db: Session, reset: bool = False) -> None:
    if reset:
        db.query(LoadListing).delete()
        db.query(TruckAgent).delete()
        db.commit()
    if db.query(TruckAgent).count() == 0:
        for a in DEMO_AGENTS:
            db.add(TruckAgent(**a, is_demo=True))
    if db.query(LoadListing).count() == 0:
        for l in DEMO_LISTINGS:
            db.add(LoadListing(**l, is_demo=True))
    db.commit()
