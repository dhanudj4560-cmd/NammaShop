"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { calculateDistanceKm, hasValidCoordinates, type GeoPoint } from "@/lib/geo";

export interface NearbyMapBranchPin {
  branchId: string;
  shopName: string;
  branchName: string;
  area: string;
  latitude: number;
  longitude: number;
  isConnected?: boolean;
}

interface NearbyShopsMapProps {
  branches: NearbyMapBranchPin[];
  buyerLocation: GeoPoint | null;
  selectedBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  onDoubleTapBranch?: (branchId: string) => void;
  isVisible?: boolean;
  fitAllSignal?: number;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];
const DEFAULT_ZOOM = 12;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createBranchMarkerIcon(
  isSelected: boolean,
  isConnected: boolean
): L.DivIcon {
  const bg = isSelected
    ? "#065f46"
    : isConnected
    ? "#047857"
    : "#0f172a";
  const ring = isSelected
    ? "0 0 0 4px rgba(16, 185, 129, 0.35), 0 4px 10px rgba(15, 23, 42, 0.35)"
    : "0 2px 6px rgba(15, 23, 42, 0.28)";
  const size = isSelected ? 34 : 28;

  return L.divIcon({
    className: "nammashop-map-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:system-ui,-apple-system,sans-serif;font-weight:700;font-size:${
      isSelected ? 13 : 11
    }px;">
      <svg width="${isSelected ? 16 : 13}" height="${
      isSelected ? 16 : 13
    }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3.5 9l1.4-4.8A1 1 0 0 1 5.85 3.5h12.3a1 1 0 0 1 .95.7L20.5 9"></path>
        <path d="M5 12v8.5h14V12"></path>
      </svg>
    </div>`,
  });
}

function createBuyerLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "nammashop-buyer-pin",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:rgba(37,99,235,0.2);display:flex;align-items:center;justify-content:center;">
      <div style="width:11px;height:11px;border-radius:9999px;background:#2563eb;border:2px solid #ffffff;box-shadow:0 1px 4px rgba(15,23,42,0.35);"></div>
    </div>`,
  });
}

function fitMapToPins(map: L.Map, pins: NearbyMapBranchPin[]) {
  if (pins.length === 0) return;
  map.stop();
  if (pins.length === 1) {
    map.setView([pins[0].latitude, pins[0].longitude], 14, {
      animate: false,
    });
    return;
  }
  const bounds = L.latLngBounds(
    pins.map((b) => [b.latitude, b.longitude] as [number, number])
  );
  map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15, animate: false });
}

export default function NearbyShopsMap({
  branches,
  buyerLocation,
  selectedBranchId,
  onSelectBranch,
  onDoubleTapBranch,
  isVisible = true,
  fitAllSignal = 0,
  className = "",
}: NearbyShopsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const branchLayerRef = useRef<L.LayerGroup | null>(null);
  const buyerLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectBranchRef = useRef(onSelectBranch);
  const onDoubleTapBranchRef = useRef(onDoubleTapBranch);
  const lastMarkerTapRef = useRef<{ branchId: string; timestamp: number } | null>(
    null
  );
  const lastDoubleTriggerRef = useRef<{
    branchId: string;
    timestamp: number;
  } | null>(null);
  const lastBuyerCoordsKeyRef = useRef<string | null>(null);
  const lastFitSignalRef = useRef<number>(fitAllSignal);

  useEffect(() => {
    onSelectBranchRef.current = onSelectBranch;
  }, [onSelectBranch]);

  useEffect(() => {
    onDoubleTapBranchRef.current = onDoubleTapBranch;
  }, [onDoubleTapBranch]);

  // Initialize Leaflet map instance once on client mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: true,
      zoomAnimation: false,
      markerZoomAnimation: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const branchLayer = L.layerGroup().addTo(map);
    const buyerLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    branchLayerRef.current = branchLayer;
    buyerLayerRef.current = buyerLayer;

    const resizeTimer = window.setTimeout(() => {
      if (
        mapRef.current === map &&
        el.clientWidth > 0 &&
        el.clientHeight > 0
      ) {
        map.invalidateSize({ animate: false });
      }
    }, 100);

    return () => {
      window.clearTimeout(resizeTimer);
      map.stop();
      map.remove();
      mapRef.current = null;
      branchLayerRef.current = null;
      buyerLayerRef.current = null;
      lastBuyerCoordsKeyRef.current = null;
    };
  }, []);

  // Re-invalidate when container resizes or mobile view toggles back to map
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el) return;

    const frame = window.requestAnimationFrame(() => {
      if (
        mapRef.current === map &&
        el.clientWidth > 0 &&
        el.clientHeight > 0
      ) {
        map.invalidateSize({ animate: false });
      }
    });

    if (typeof ResizeObserver === "undefined") {
      return () => window.cancelAnimationFrame(frame);
    }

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
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [isVisible]);

  // Update buyer location marker and keep buyer + nearby shops sensibly framed
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    const buyerLayer = buyerLayerRef.current;
    if (!map || !el || !buyerLayer) return;

    buyerLayer.clearLayers();

    if (
      !buyerLocation ||
      !hasValidCoordinates(buyerLocation.latitude, buyerLocation.longitude)
    ) {
      lastBuyerCoordsKeyRef.current = null;
      return;
    }

    const marker = L.marker([buyerLocation.latitude, buyerLocation.longitude], {
      icon: createBuyerLocationIcon(),
      zIndexOffset: 150,
    });
    marker.bindTooltip("Your current location", { direction: "top" });
    marker.addTo(buyerLayer);

    const coordsKey = `${buyerLocation.latitude.toFixed(
      5
    )},${buyerLocation.longitude.toFixed(5)}`;
    if (
      lastBuyerCoordsKeyRef.current !== coordsKey &&
      el.clientWidth > 0 &&
      el.clientHeight > 0
    ) {
      map.stop();
      map.invalidateSize({ animate: false });
      const validBranches = branches.filter((b) =>
        hasValidCoordinates(b.latitude, b.longitude)
      );
      const nearbyBranches = validBranches.filter(
        (b) =>
          calculateDistanceKm(buyerLocation, {
            latitude: b.latitude,
            longitude: b.longitude,
          }) <= 100
      );

      if (nearbyBranches.length > 0 && !selectedBranchId) {
        const bounds = L.latLngBounds([
          [buyerLocation.latitude, buyerLocation.longitude],
          ...nearbyBranches.map(
            (b) => [b.latitude, b.longitude] as [number, number]
          ),
        ]);
        map.fitBounds(bounds, {
          padding: [48, 48],
          maxZoom: 14,
          animate: false,
        });
      } else if (!selectedBranchId) {
        map.setView([buyerLocation.latitude, buyerLocation.longitude], 13, {
          animate: false,
        });
      }
      lastBuyerCoordsKeyRef.current = coordsKey;
    }
  }, [buyerLocation, branches, selectedBranchId, isVisible]);

  // Render branch markers and handle focus / fit updates
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    const branchLayer = branchLayerRef.current;
    if (!map || !el || !branchLayer) return;

    branchLayer.clearLayers();

    const validBranches = branches.filter((b) =>
      hasValidCoordinates(b.latitude, b.longitude)
    );

    validBranches.forEach((branch) => {
      const isSelected = branch.branchId === selectedBranchId;
      const marker = L.marker([branch.latitude, branch.longitude], {
        icon: createBranchMarkerIcon(isSelected, Boolean(branch.isConnected)),
        zIndexOffset: isSelected ? 600 : 300,
        bubblingMouseEvents: false,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.3;"><strong>${escapeHtml(
          branch.shopName
        )}</strong><br/><span>${escapeHtml(branch.branchName)} · ${escapeHtml(
          branch.area
        )}</span></div>`,
        { direction: "top", offset: [0, -8] }
      );

      const triggerDoubleTap = () => {
        const now = Date.now();
        if (
          lastDoubleTriggerRef.current &&
          lastDoubleTriggerRef.current.branchId === branch.branchId &&
          now - lastDoubleTriggerRef.current.timestamp < 180
        ) {
          return;
        }
        lastDoubleTriggerRef.current = {
          branchId: branch.branchId,
          timestamp: now,
        };
        onDoubleTapBranchRef.current?.(branch.branchId);
      };

      marker.on("click", (e: L.LeafletMouseEvent) => {
        if (e.originalEvent) {
          L.DomEvent.stopPropagation(e.originalEvent);
        }
        onSelectBranchRef.current(branch.branchId);

        const now = Date.now();
        const isRapidSecondTap =
          lastMarkerTapRef.current !== null &&
          lastMarkerTapRef.current.branchId === branch.branchId &&
          now - lastMarkerTapRef.current.timestamp <= 380;
        const clickDetail =
          e.originalEvent && "detail" in e.originalEvent
            ? Number(e.originalEvent.detail)
            : 0;

        if (isRapidSecondTap || clickDetail >= 2) {
          lastMarkerTapRef.current = null;
          triggerDoubleTap();
        } else {
          lastMarkerTapRef.current = {
            branchId: branch.branchId,
            timestamp: now,
          };
        }
      });

      marker.on("dblclick", (e: L.LeafletMouseEvent) => {
        if (e.originalEvent) {
          L.DomEvent.stop(e.originalEvent);
        }
        onSelectBranchRef.current(branch.branchId);
        triggerDoubleTap();
      });

      marker.addTo(branchLayer);
    });

    const isContainerReady = el.clientWidth > 0 && el.clientHeight > 0;
    const fitRequested = fitAllSignal !== lastFitSignalRef.current;
    let rafId: number | null = null;
    let panTimerId: number | null = null;

    if (fitRequested) {
      lastFitSignalRef.current = fitAllSignal;
      if (validBranches.length > 0 && isContainerReady) {
        rafId = window.requestAnimationFrame(() => {
          if (
            mapRef.current !== map ||
            el.clientWidth === 0 ||
            el.clientHeight === 0
          ) {
            return;
          }
          map.invalidateSize({ animate: false });
          fitMapToPins(map, validBranches);
        });
      }
    } else if (selectedBranchId) {
      const selected = validBranches.find(
        (b) => b.branchId === selectedBranchId
      );
      if (selected) {
        const focusSelected = () => {
          if (
            mapRef.current !== map ||
            el.clientWidth === 0 ||
            el.clientHeight === 0
          ) {
            return;
          }
          map.stop();
          map.invalidateSize({ animate: false });
          map.setView(
            [selected.latitude, selected.longitude],
            Math.max(map.getZoom(), 15),
            { animate: false }
          );
        };

        const pendingTapForSelected =
          lastMarkerTapRef.current !== null &&
          lastMarkerTapRef.current.branchId === selectedBranchId &&
          Date.now() - lastMarkerTapRef.current.timestamp < 280;

        if (pendingTapForSelected) {
          // Wait briefly so a rapid second tap lands on the same screen coordinates
          panTimerId = window.setTimeout(() => {
            rafId = window.requestAnimationFrame(focusSelected);
          }, 260);
        } else {
          rafId = window.requestAnimationFrame(focusSelected);
        }
      }
    } else if (!buyerLocation && validBranches.length > 0 && isContainerReady) {
      rafId = window.requestAnimationFrame(() => {
        if (
          mapRef.current !== map ||
          el.clientWidth === 0 ||
          el.clientHeight === 0
        ) {
          return;
        }
        map.invalidateSize({ animate: false });
        fitMapToPins(map, validBranches);
      });
    }

    return () => {
      if (panTimerId !== null) {
        window.clearTimeout(panTimerId);
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [branches, selectedBranchId, buyerLocation, isVisible, fitAllSignal]);

  return (
    <div
      className={`relative isolate z-0 overflow-hidden bg-slate-100 ${className}`}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Registered NammaShop branches map"
      />
    </div>
  );
}
