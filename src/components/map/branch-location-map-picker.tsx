"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { hasValidCoordinates } from "@/lib/geo";

export type PinPickSource = "map_click" | "map_drag";

interface BranchLocationMapPickerProps {
  latitude?: number;
  longitude?: number;
  onSelectCoordinates: (
    latitude: number,
    longitude: number,
    source: PinPickSource
  ) => void;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];
const DEFAULT_ZOOM = 12;
const PIN_ZOOM = 16;

function createDraggableBranchPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "nammashop-picker-pin",
    iconSize: [36, 36],
    iconAnchor: [18, 34],
    html: `<div style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="#065f46" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 3px 6px rgba(15,23,42,0.38));" aria-hidden="true">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
        <circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"></circle>
      </svg>
    </div>`,
  });
}

export default function BranchLocationMapPicker({
  latitude,
  longitude,
  onSelectCoordinates,
  className = "",
}: BranchLocationMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectCoordinates);
  const lastCenteredKeyRef = useRef<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelectCoordinates;
  }, [onSelectCoordinates]);

  // Initialize Leaflet map once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialHasCoords = hasValidCoordinates(latitude, longitude);
    const initialCenter: [number, number] = initialHasCoords
      ? [latitude!, longitude!]
      : DEFAULT_CENTER;

    const map = L.map(el, {
      center: initialCenter,
      zoom: initialHasCoords ? PIN_ZOOM : DEFAULT_ZOOM,
      zoomControl: true,
      zoomAnimation: false,
      markerZoomAnimation: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      onSelectRef.current(nextLat, nextLng, "map_click");
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      if (
        mapRef.current === map &&
        el.clientWidth > 0 &&
        el.clientHeight > 0
      ) {
        map.invalidateSize({ animate: false });
      }
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.stop();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      lastCenteredKeyRef.current = null;
    };
    // Initial center uses coordinates at mount; subsequent updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep map dimensions accurate inside modals / collapsible sections
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (
        mapRef.current === map &&
        el.clientWidth > 0 &&
        el.clientHeight > 0
      ) {
        map.invalidateSize({ animate: false });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Sync draggable pin with current form coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const valid = hasValidCoordinates(latitude, longitude);
    if (!valid) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      lastCenteredKeyRef.current = null;
      return;
    }

    const lat = latitude!;
    const lng = longitude!;

    if (!markerRef.current) {
      const marker = L.marker([lat, lng], {
        draggable: true,
        icon: createDraggableBranchPinIcon(),
      });
      marker.bindTooltip("Drag pin to adjust branch location", {
        direction: "top",
        offset: [0, -28],
      });
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        const nextLat = Number(pos.lat.toFixed(6));
        const nextLng = Number(pos.lng.toFixed(6));
        lastCenteredKeyRef.current = `${nextLat.toFixed(6)},${nextLng.toFixed(6)}`;
        onSelectRef.current(nextLat, nextLng, "map_drag");
      });
      marker.addTo(map);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([lat, lng]);
    }

    const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    const el = containerRef.current;
    if (
      lastCenteredKeyRef.current !== key &&
      el &&
      el.clientWidth > 0 &&
      el.clientHeight > 0
    ) {
      map.stop();
      map.invalidateSize({ animate: false });
      const targetZoom = Math.max(map.getZoom(), 15);
      map.setView([lat, lng], targetZoom, { animate: false });
      lastCenteredKeyRef.current = key;
    }
  }, [latitude, longitude]);

  return (
    <div
      className={`relative isolate z-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 ${className}`}
    >
      <div
        ref={containerRef}
        className="h-[230px] w-full cursor-crosshair sm:h-[260px]"
        aria-label="Interactive shop branch location picker map"
      />
    </div>
  );
}
