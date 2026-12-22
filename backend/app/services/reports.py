from urllib.parse import quote


def fmt_time(minutes: float) -> str:
    h = int(minutes // 60) % 24
    m = int(minutes % 60)
    return f"{h:02d}:{m:02d}"


def build_driver_sheets(routes: list) -> list:
    """Generates English + Telugu route sheets and WhatsApp share URL with Google Maps links."""
    sheets = []
    for r in routes:
        stops_en = []
        stops_te = []
        map_points = [f"{r['depot_lat']},{r['depot_lon']}"]

        for i, st in enumerate(r.get("stops", []), start=1):
            gmap = f"https://maps.google.com/?q={st['lat']},{st['lon']}"
            map_points.append(f"{st['lat']},{st['lon']}")
            arr = fmt_time(st["arrival_min"])
            stops_en.append(
                f"{i}. {st['customer_name']} ({st['area']}) | {st['weight_kg']}kg | ETA {arr} | {gmap}"
            )
            stops_te.append(
                f"{i}. {st['customer_name']} ({st['area']}) | బరువు: {st['weight_kg']}kg | సమయం: {arr} | {gmap}"
            )

        en_text = "\n".join([
            f"FLEETMIND AI - ROUTE SHEET ({r['vehicle_id']} / {r['reg_number']})",
            f"Driver: {r['driver_name']} | Depot: {r['depot_name']}",
            f"Total Stops: {len(r['stops'])} | Load: {r['load_kg']} kg ({r['weight_util_pct']}%) | Distance: {r['distance_km']} km",
            "---",
            *stops_en,
            "---",
            f"Return to: {r['depot_name']}",
        ])

        te_text = "\n".join([
            f"ఫ్లీట్‌మైండ్ AI - డ్రైవర్ రూట్ షీట్ ({r['vehicle_id']} / {r['reg_number']})",
            f"డ్రైవర్: {r['driver_name']} | డిపో: {r['depot_name']}",
            f"మొత్తం స్టాప్‌లు: {len(r['stops'])} | బరువు: {r['load_kg']} kg ({r['weight_util_pct']}%) | దూరం: {r['distance_km']} km",
            "---",
            *stops_te,
            "---",
            f"తిరిగి వెళ్ళవలసిన డిపో: {r['depot_name']}",
        ])

        wa_msg = f"{te_text}\n\n{en_text}"
        phone = "".join(ch for ch in (r.get("driver_phone") or "") if ch.isdigit())
        if len(phone) == 10:
            phone = "91" + phone
        wa_url = f"https://wa.me/{phone}?text={quote(wa_msg)}" if phone else f"https://wa.me/?text={quote(wa_msg)}"

        sheets.append({
            "vehicle_id": r["vehicle_id"],
            "driver_name": r["driver_name"],
            "depot_name": r["depot_name"],
            "stops_count": len(r["stops"]),
            "distance_km": r["distance_km"],
            "english_sheet": en_text,
            "telugu_sheet": te_text,
            "whatsapp_url": wa_url,
            "reason": r.get("reason", ""),
        })
    return sheets
