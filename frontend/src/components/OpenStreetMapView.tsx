import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { HospitalItem } from '../lib/api';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createPinIcon(color: string, active: boolean, isUser = false): L.DivIcon {
  const size = isUser ? 18 : active ? 28 : 22;
  const ring = active ? '0 0 0 4px rgba(24, 119, 184, 0.25)' : '0 2px 6px rgba(18, 59, 85, 0.25)';
  return L.divIcon({
    className: 'sc-osm-marker',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:${ring};transition:transform 150ms ease;"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export function OpenStreetMapView({
  userCoords,
  hospitals,
  selectedId,
  onSelect,
  heightClass = 'h-[380px] sm:h-[440px] lg:h-[460px]',
}: {
  userCoords: { lat: number; lng: number };
  hospitals: HospitalItem[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    try {
      const map = L.map(el, {
        center: [userCoords.lat, userCoords.lng],
        zoom: 12,
        zoomControl: true,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;

      const rafId = window.requestAnimationFrame(() => map.invalidateSize());
      const sizeTimer = window.setTimeout(() => map.invalidateSize(), 200);
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize()) : null;
      ro?.observe(el);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(sizeTimer);
        ro?.disconnect();
        map.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
        markersRef.current.clear();
      };
    } catch {
      // Safe no-op in jsdom or environments without canvas geometry
      return undefined;
    }
  }, []);

  // Sync markers whenever coordinates, results, or selection change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersRef.current.clear();

    const userMarker = L.marker([userCoords.lat, userCoords.lng], {
      icon: createPinIcon('#123B55', false, true),
      title: 'Your reference location',
    }).bindPopup('<strong>Selected location</strong><br/>Search radius centers here.');
    userMarker.addTo(group);

    const bounds = L.latLngBounds([[userCoords.lat, userCoords.lng]]);

    hospitals.slice(0, 40).forEach((h) => {
      const active = selectedId === h.id;
      const color =
        h.facilityType === 'Pharmacy'
          ? '#0E7490'
          : h.emergencyAvailable
            ? '#1E6B4B'
            : '#1877B8';
      const marker = L.marker([h.latitude, h.longitude], {
        icon: createPinIcon(color, active, false),
        title: h.name,
        zIndexOffset: active ? 500 : 0,
      });

      const dirUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${userCoords.lat},${userCoords.lng};${h.latitude},${h.longitude}`;
      const badge = h.facilityType || (h.source === 'OSM' ? 'OpenStreetMap' : 'Verified Facility');
      const distText = h.distanceKm != null ? `${h.distanceKm} km away` : '';

      marker.bindPopup(
        `<div style="min-width:190px;font-family:Inter,sans-serif;line-height:1.45;">
          <div style="font-size:11px;font-weight:600;color:#1877B8;text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(badge)}</div>
          <div style="font-size:14px;font-weight:600;color:#123B55;margin-top:2px;">${escapeHtml(h.name)}</div>
          <div style="font-size:12px;color:#516373;margin-top:2px;">${escapeHtml(h.address)}${h.city ? `, ${escapeHtml(h.city)}` : ''}</div>
          ${distText ? `<div style="font-size:12px;color:#263746;margin-top:4px;font-weight:500;">${escapeHtml(distText)}</div>` : ''}
          <a href="${dirUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;padding:4px 10px;border-radius:6px;background:#1877B8;color:#FFFFFF;font-size:12px;font-weight:500;text-decoration:none;">Get Directions</a>
        </div>`
      );

      marker.on('click', () => onSelectRef.current(h.id));
      marker.addTo(group);
      markersRef.current.set(h.id, marker);
      bounds.extend([h.latitude, h.longitude]);
    });

    if (selectedId != null && markersRef.current.has(selectedId)) {
      const m = markersRef.current.get(selectedId)!;
      map.panTo(m.getLatLng(), { animate: true });
      m.openPopup();
    } else if (hospitals.length > 0) {
      map.fitBounds(bounds.pad(0.18), { maxZoom: 13 });
    } else {
      map.setView([userCoords.lat, userCoords.lng], 12);
    }
  }, [userCoords, hospitals, selectedId]);

  return (
    <figure className="sc-card overflow-hidden p-4 space-y-2.5">
      <div
        ref={containerRef}
        role="region"
        aria-label="OpenStreetMap interactive map of nearby hospitals and clinics"
        className={`${heightClass} w-full rounded-xl border border-[var(--color-border)] bg-[var(--sc-slate-50)] z-0`}
      />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[var(--color-ink-muted)]">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1E6B4B]" aria-hidden="true" />
            Emergency / Hospital
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1877B8]" aria-hidden="true" />
            Clinic / Doctor
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0E7490]" aria-hidden="true" />
            Pharmacy
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#123B55]" aria-hidden="true" />
            You
          </span>
        </span>
        <span>Live OpenStreetMap</span>
      </figcaption>
    </figure>
  );
}
