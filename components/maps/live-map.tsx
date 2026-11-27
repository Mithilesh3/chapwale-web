"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";

// Leaflet + OpenStreetMap tiles: free, no API key. Swap tiles with NEXT_PUBLIC_MAP_TILE_URL
// (and NEXT_PUBLIC_MAP_ATTRIBUTION) if traffic outgrows the OSM tile usage policy.
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const DEFAULT_CENTER: L.LatLngTuple = [25.7464, 82.6837]; // Jaunpur

type Point = { latitude: number; longitude: number };

export type LiveMapProps = {
  rider: (Point & { accuracy?: number; stale?: boolean }) | null;
  customer: (Point & { approximate?: boolean }) | null;
  /** Restaurant start point (only when configured). */
  restaurant?: Point | null;
  path: Array<[number, number]> | null;
  /** Label for the moving marker ("Delivery partner" for customers, "You" for the rider). */
  riderLabel?: string;
};

function badge(emoji: string, background: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:9999px;background:${background};border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.45);font-size:19px;line-height:1">${emoji}</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

export default function LiveMap({ rider, customer, restaurant = null, path, riderLabel = "Delivery partner" }: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{ rider?: L.Marker; accuracy?: L.Circle; customer?: L.Marker; restaurant?: L.Marker; route?: L.Polyline }>({});
  const fittedRef = useRef<"none" | "partial" | "both">("none");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true }).setView(DEFAULT_CENTER, 13);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    mapRef.current = map;
    const layers = layersRef.current;

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = {};
      fittedRef.current = "none";
      void layers;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const layers = layersRef.current;

    if (customer) {
      const at: L.LatLngTuple = [customer.latitude, customer.longitude];
      if (!layers.customer) {
        layers.customer = L.marker(at, { icon: badge("🏠", "#16a34a"), title: "Delivery location", keyboard: false })
          .bindTooltip(customer.approximate ? "Delivery area (approximate)" : "Delivery location")
          .addTo(map);
      } else {
        layers.customer.setLatLng(at);
      }
    }

    if (restaurant && !layers.restaurant) {
      layers.restaurant = L.marker([restaurant.latitude, restaurant.longitude], { icon: badge("🍽️", "#7c3aed"), title: "ChaapWale (start)", keyboard: false })
        .bindTooltip("ChaapWale — start point")
        .addTo(map);
    }

    if (rider) {
      const at: L.LatLngTuple = [rider.latitude, rider.longitude];
      if (!layers.rider) {
        layers.rider = L.marker(at, { icon: badge("🛵", "#ea580c"), title: riderLabel, keyboard: false, zIndexOffset: 500 })
          .bindTooltip(riderLabel)
          .addTo(map);
      } else {
        layers.rider.setLatLng(at);
      }
      layers.rider.setOpacity(rider.stale ? 0.55 : 1);
      const radius = Math.min(rider.accuracy ?? 0, 300);
      if (radius > 15) {
        if (!layers.accuracy) {
          layers.accuracy = L.circle(at, { radius, color: "#ea580c", weight: 1, fillOpacity: 0.08 }).addTo(map);
        } else {
          layers.accuracy.setLatLng(at).setRadius(radius);
        }
      } else if (layers.accuracy) {
        layers.accuracy.remove();
        delete layers.accuracy;
      }
    } else {
      layers.rider?.remove();
      layers.accuracy?.remove();
      delete layers.rider;
      delete layers.accuracy;
    }

    if (path && path.length >= 2) {
      if (!layers.route) {
        layers.route = L.polyline(path, { color: "#ff6b00", weight: 5, opacity: 0.85 }).addTo(map);
      } else {
        layers.route.setLatLngs(path);
      }
    } else if (layers.route) {
      layers.route.remove();
      delete layers.route;
    }

    // Frame the map once when data first arrives, and again when both points are known.
    // After that the customer can pan/zoom freely without the map jumping back.
    const points: L.LatLngTuple[] = [
      ...(rider ? [[rider.latitude, rider.longitude] as L.LatLngTuple] : []),
      ...(customer ? [[customer.latitude, customer.longitude] as L.LatLngTuple] : []),
      ...(restaurant ? [[restaurant.latitude, restaurant.longitude] as L.LatLngTuple] : []),
    ];
    const level = points.length >= 2 ? "both" : points.length === 1 ? "partial" : "none";
    if (level !== "none" && level !== fittedRef.current && fittedRef.current !== "both") {
      if (points.length >= 2) {
        map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 16 });
      } else {
        map.setView(points[0], 15);
      }
      fittedRef.current = level;
    }
  }, [rider, customer, restaurant, path, riderLabel]);

  return <div ref={containerRef} className="h-full w-full" role="region" aria-label="Live delivery map" />;
}
