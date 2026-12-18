"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { MapPinIcon, CheckCircleIcon } from "@/components/icons";
import {
  formatCoordinates,
  hasValidCoordinates,
  parseCoordinateInput,
} from "@/lib/geo";
import type { PinPickSource } from "@/components/map/branch-location-map-picker";

const BranchLocationMapPicker = dynamic(
  () => import("@/components/map/branch-location-map-picker"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[230px] w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 sm:h-[260px]">
        Loading interactive map picker...
      </div>
    ),
  }
);

interface BranchLocationPickerProps {
  latitude: string;
  longitude: string;
  latitudeError?: string;
  longitudeError?: string;
  onChangeCoordinates: (latitude: string, longitude: string) => void;
  defaultMapExpanded?: boolean;
  title?: string;
  subtitle?: string;
}

export function BranchLocationPicker({
  latitude,
  longitude,
  latitudeError,
  longitudeError,
  onChangeCoordinates,
  defaultMapExpanded = false,
  title = "Shop Map Location (GPS / Map Pin)",
  subtitle = "Address details alone do not place a pin on the buyer map. Capture GPS or pick the exact branch spot on the map.",
}: BranchLocationPickerProps) {
  const [mapExpanded, setMapExpanded] = useState(defaultMapExpanded);
  const [geoState, setGeoState] = useState<{
    loading: boolean;
    error?: string;
    message?: string;
  }>({ loading: false });

  useEffect(() => {
    void import("@/components/map/branch-location-map-picker");
  }, []);

  const parsedLat = parseCoordinateInput(latitude, "latitude");
  const parsedLng = parseCoordinateInput(longitude, "longitude");
  const validCoords = hasValidCoordinates(parsedLat.value, parsedLng.value);

  const handleUseCurrentLocation = () => {
    if (
      typeof window === "undefined" ||
      !("geolocation" in navigator) ||
      !navigator.geolocation
    ) {
      setGeoState({
        loading: false,
        error:
          "Browser geolocation is unavailable here. Use Choose Location on Map or enter coordinates manually.",
      });
      setMapExpanded(true);
      return;
    }

    setGeoState({ loading: true });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        onChangeCoordinates(String(lat), String(lng));
        setMapExpanded(true);
        setGeoState({
          loading: false,
          message: `Location captured (${formatCoordinates(
            lat,
            lng
          )}). Drag the pin on the map if you need to adjust it.`,
        });
      },
      (err) => {
        const reason =
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Click Choose Location on Map below to place your shop pin manually."
            : err.code === err.TIMEOUT
            ? "GPS request timed out. Try again or use Choose Location on Map below."
            : "Unable to capture current GPS position. Use Choose Location on Map below.";
        setGeoState({ loading: false, error: reason });
        setMapExpanded(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleMapSelect = (
    lat: number,
    lng: number,
    source: PinPickSource
  ) => {
    onChangeCoordinates(String(lat), String(lng));
    setGeoState({
      loading: false,
      message:
        source === "map_drag"
          ? `Pin adjusted (${formatCoordinates(lat, lng)}).`
          : `Map location selected (${formatCoordinates(lat, lng)}).`,
    });
  };

  const handleClear = () => {
    onChangeCoordinates("", "");
    setGeoState({ loading: false });
  };

  const getCoordInputClass = (hasError?: boolean) =>
    `w-full rounded-lg border bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
      hasError
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
        : "border-slate-200 focus:border-emerald-700 focus:ring-emerald-700/15"
    }`;

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">{title}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
            {subtitle}
          </p>
        </div>

        {(latitude.trim() || longitude.trim()) && (
          <button
            type="button"
            onClick={handleClear}
            className="shrink-0 self-start rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
          >
            Clear Pin
          </button>
        )}
      </div>

      {/* Primary Location Capture Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={geoState.loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <MapPinIcon className="h-3.5 w-3.5 text-emerald-700" />
          <span>
            {geoState.loading ? "Capturing GPS..." : "Use My Current Location"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMapExpanded((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            mapExpanded
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100"
          }`}
        >
          <MapPinIcon className="h-3.5 w-3.5" />
          <span>
            {mapExpanded ? "Hide Map Picker" : "Choose Location on Map"}
          </span>
        </button>
      </div>

      {/* Confirmation / Error Feedback */}
      {geoState.error && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
          {geoState.error}
        </p>
      )}
      {geoState.message && !geoState.error && (
        <p className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900">
          <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          <span>{geoState.message}</span>
        </p>
      )}

      {/* Interactive Map Picker */}
      {mapExpanded && (
        <div className="space-y-1.5">
          <BranchLocationMapPicker
            latitude={validCoords ? parsedLat.value : undefined}
            longitude={validCoords ? parsedLng.value : undefined}
            onSelectCoordinates={handleMapSelect}
          />
          <p className="text-[11px] text-slate-500">
            Click anywhere on the map to drop the shop pin, or drag the pin to
            fine-tune the exact storefront location.
          </p>
        </div>
      )}

      {/* Verified Coordinate Fields */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-700">
            Latitude
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={latitude}
            onChange={(e) => {
              onChangeCoordinates(e.target.value, longitude);
              if (geoState.message || geoState.error) {
                setGeoState({ loading: false });
              }
            }}
            placeholder="e.g. 12.971599"
            aria-label="Branch latitude"
            className={getCoordInputClass(Boolean(latitudeError))}
          />
          {latitudeError && (
            <p className="mt-1 text-xs text-red-600">{latitudeError}</p>
          )}
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-700">
            Longitude
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={longitude}
            onChange={(e) => {
              onChangeCoordinates(latitude, e.target.value);
              if (geoState.message || geoState.error) {
                setGeoState({ loading: false });
              }
            }}
            placeholder="e.g. 77.594563"
            aria-label="Branch longitude"
            className={getCoordInputClass(Boolean(longitudeError))}
          />
          {longitudeError && (
            <p className="mt-1 text-xs text-red-600">{longitudeError}</p>
          )}
        </div>
      </div>

      {/* Honest Verification Status */}
      <p className="text-[11px] text-slate-500">
        {validCoords ? (
          <span className="font-medium text-emerald-800">
            Pin ready for Nearby Shops:{" "}
            <span className="font-mono">
              {formatCoordinates(parsedLat.value!, parsedLng.value!)}
            </span>
          </span>
        ) : (
          <span>
            No coordinates captured yet — this branch will appear in the text
            list until you capture GPS or pick a pin on the map.
          </span>
        )}
      </p>
    </div>
  );
}
