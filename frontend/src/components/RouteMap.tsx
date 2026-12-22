import React, { useEffect, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Maximize2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { Depot, Shipment, VehicleRoute } from '../types';

const ROUTE_COLORS = [
  '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4',
  '#F97316', '#EC4899', '#22C55E', '#EAB308', '#6366F1',
];

interface Props {
  depots: Depot[];
  shipments: Shipment[];
  routes: VehicleRoute[];
  selectedVehicleId: string | null;
  unassignedIds: string[];
  alerts?: { id: string; title: string; area: string; lat: number; lon: number; severity: string; approved: boolean }[];
  onSelectVehicle: (vid: string | null) => void;
}

/** Keeps Leaflet sized crisply when sidebars collapse or viewports resize. */
const MapController: React.FC<{ points: [number, number][] }> = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(container);
    const t = window.setTimeout(() => map.invalidateSize({ animate: false }), 120);
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, [map]);

  const handleFit = () => {
    if (!points.length) return;
    const bounds = L.latLngBounds(points.map(([lat, lon]) => L.latLng(lat, lon)));
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
  };

  return (
    <button
      type="button"
      onClick={handleFit}
      title="Fit all stops to view"
      aria-label="Fit map bounds to all stops"
      className="leaflet-top leaflet-right mt-3 mr-3 pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F172A] shadow-sm backdrop-blur-sm transition-colors hover:bg-slate-50 dark:border-[#27272A] dark:bg-[#111114]/95 dark:text-[#FAFAFA] dark:hover:bg-zinc-800"
      style={{ zIndex: 450, position: 'absolute', top: 0, right: 0 }}
    >
      <Maximize2 className="h-3.5 w-3.5" />
      <span>Fit bounds</span>
    </button>
  );
};

function makeStopIcon(num: number, color: string, dimmed: boolean) {
  return L.divIcon({
    className: 'fm-pin-icon',
    html: `<div style="
      width:24px;height:24px;border-radius:999px;
      background:${color};color:#fff;
      border:2px solid #ffffff;
      font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 3px 10px rgba(0,0,0,0.35);
      opacity:${dimmed ? 0.3 : 1};
    ">${num}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function makeDepotIcon(label: string, active: boolean) {
  const bg = active ? '#F59E0B' : '#64748B';
  return L.divIcon({
    className: 'fm-pin-icon',
    html: `<div style="
      padding:3px 7px;border-radius:7px;
      background:${bg};color:#09090B;
      border:2px solid #ffffff;
      font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:800;
      box-shadow:0 4px 12px rgba(0,0,0,0.35);
      white-space:nowrap;
    ">${label}</div>`,
    iconSize: [44, 22],
    iconAnchor: [22, 11],
  });
}

function makeDotIcon(bg: string, size = 14) {
  return L.divIcon({
    className: 'fm-pin-icon',
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:999px;
      background:${bg};border:2px solid #fff;
      box-shadow:0 2px 8px rgba(0,0,0,0.35);
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export const RouteMap: React.FC<Props> = ({
  depots,
  shipments,
  routes,
  selectedVehicleId,
  unassignedIds,
  alerts = [],
  onSelectVehicle,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const center: [number, number] = depots.length
    ? [
        depots.reduce((a, d) => a + d.lat, 0) / depots.length,
        depots.reduce((a, d) => a + d.lon, 0) / depots.length,
      ]
    : [17.728, 83.275];

  const allPoints = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [];
    depots.forEach((d) => pts.push([d.lat, d.lon]));
    shipments.forEach((s) => pts.push([s.lat, s.lon]));
    routes.forEach((r) => r.stops.forEach((st) => pts.push([st.lat, st.lon])));
    return pts;
  }, [depots, shipments, routes]);

  const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="relative h-[480px] sm:h-[520px] w-full rounded-xl overflow-hidden border border-[#E2E8F0] bg-slate-100 dark:border-[#27272A] dark:bg-[#0D0D10]">
      <MapContainer center={center} zoom={11} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          key={isDark ? 'osm-dark' : 'osm-light'}
          attribution='&copy; OpenStreetMap contributors'
          url={tileUrl}
          className={isDark ? 'fm-osm-tiles' : ''}
        />

        <MapController points={allPoints} />

        {/* Route polylines + subtle animated directional dash overlay on active routes */}
        {routes.map((rt, idx) => {
          const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];
          const isSelected = !selectedVehicleId || selectedVehicleId === rt.vehicle_id;
          const positions =
            rt.polyline && rt.polyline.length > 1
              ? rt.polyline
              : ([
                  [rt.depot_lat, rt.depot_lon],
                  ...rt.stops.map((s) => [s.lat, s.lon] as [number, number]),
                  [rt.depot_lat, rt.depot_lon],
                ] as [number, number][]);

          return (
            <React.Fragment key={rt.vehicle_id}>
              <Polyline
                positions={positions}
                pathOptions={{
                  color,
                  weight: isSelected ? 4 : 2,
                  opacity: isSelected ? 0.85 : 0.16,
                }}
                eventHandlers={{
                  click: () =>
                    onSelectVehicle(selectedVehicleId === rt.vehicle_id ? null : rt.vehicle_id),
                }}
              />
              {isSelected && (
                <Polyline
                  positions={positions}
                  pathOptions={{
                    color: '#FFFFFF',
                    weight: 1.5,
                    opacity: isDark ? 0.55 : 0.7,
                    dashArray: '6 18',
                    className: 'fm-route-flow',
                  }}
                />
              )}
              {rt.stops.map((st, sIdx) => (
                <Marker
                  key={st.shipment_id}
                  position={[st.lat, st.lon]}
                  icon={makeStopIcon(sIdx + 1, color, !isSelected)}
                >
                  <Tooltip direction="top" offset={[0, -10]}>
                    <span className="text-xs font-semibold">
                      {rt.vehicle_id} #{sIdx + 1}: {st.customer_name}
                    </span>
                  </Tooltip>
                  <Popup>
                    <div className="text-xs space-y-1 font-sans">
                      <div className="font-bold">
                        {st.shipment_id} — {st.customer_name}
                      </div>
                      <div className="font-mono text-[11px] opacity-80">
                        Vehicle {rt.vehicle_id} · Stop #{sIdx + 1}
                      </div>
                      <div className="tabular-nums">
                        {st.weight_kg} kg · {st.volume_m3} m³ · Leg {st.leg_km} km
                      </div>
                      <div>Priority: {st.priority}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </React.Fragment>
          );
        })}

        {/* Pending shipments when no routes solved yet */}
        {routes.length === 0 &&
          shipments.map((s) => (
            <Marker key={s.id} position={[s.lat, s.lon]} icon={makeDotIcon('#64748B', 11)}>
              <Tooltip>
                {s.id}: {s.customer_name} ({s.weight_kg} kg)
              </Tooltip>
            </Marker>
          ))}

        {/* Unassigned shipments highlighted rose */}
        {shipments
          .filter((s) => unassignedIds.includes(s.id))
          .map((s) => (
            <Marker key={`un-${s.id}`} position={[s.lat, s.lon]} icon={makeDotIcon('#EF4444', 15)}>
              <Tooltip>UNASSIGNED: {s.id} ({s.customer_name})</Tooltip>
            </Marker>
          ))}

        {/* Approved Road Alert markers */}
        {alerts
          .filter((a) => a.approved)
          .map((a) => (
            <Marker key={`alr-${a.id}`} position={[a.lat, a.lon]} icon={makeDotIcon('#F59E0B', 16)}>
              <Tooltip direction="top">⚠ {a.area}: {a.title}</Tooltip>
            </Marker>
          ))}

        {/* Depot pins */}
        {depots.map((d) => (
          <Marker key={d.id} position={[d.lat, d.lon]} icon={makeDepotIcon(d.id, d.active)}>
            <Popup>
              <div className="text-xs space-y-0.5">
                <div className="font-bold">{d.name}</div>
                <div className="opacity-80">
                  {d.area} · {d.active ? 'ACTIVE' : 'CLOSED'}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Compact floating non-overlapping legend */}
      <div
        className="pointer-events-none flex flex-wrap items-center gap-3 rounded-lg border border-[#E2E8F0] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#0F172A] shadow-sm backdrop-blur-sm dark:border-[#27272A] dark:bg-[#111114]/95 dark:text-[#FAFAFA]"
        style={{ position: 'absolute', left: 12, bottom: 12, zIndex: 450 }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B] border border-white" />
          Depot
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#3B82F6] border border-white" />
          Stop
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444] border border-white" />
          Unassigned
        </span>
      </div>
    </div>
  );
};
