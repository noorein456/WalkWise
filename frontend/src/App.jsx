
import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  ZoomControl,
  useMap
} from "react-leaflet";

import "./App.css";

const CATEGORIES = [
  { name: "Residential roads", color: "#64748b" },
  { name: "Major roads", color: "#d97757" },
  { name: "Service roads", color: "#e5a33d" },
  { name: "Paths", color: "#2496d8" },
  { name: "Footways", color: "#16a36a" },
  { name: "Living streets", color: "#9b72cf" }
];

const ACCESSIBILITY_ATTRIBUTES = [
  "width",
  "surface",
  "smoothness",
  "lit",
  "access",
  "incline",
  "kerb",
  "tactile_paving",
  "crossing"
];

const INSPECTOR_ATTRIBUTES = [
  { key: "highway", label: "Infrastructure type" },
  { key: "name", label: "Street name" },
  { key: "length", label: "Approx. segment length", unit: "m" },
  { key: "width", label: "Width", unit: "m" },
  { key: "surface", label: "Surface" },
  { key: "smoothness", label: "Smoothness" },
  { key: "lit", label: "Street lighting" },
  { key: "access", label: "Access" },
  { key: "incline", label: "Incline" },
  { key: "kerb", label: "Kerb information" },
  { key: "tactile_paving", label: "Tactile paving" },
  { key: "crossing", label: "Crossing information" },
  { key: "footway", label: "Footway type" },
  { key: "bridge", label: "Bridge" },
  { key: "oneway", label: "One-way" },
  { key: "maxspeed", label: "Maximum speed" }
];

function getInfrastructureType(feature) {
  const highway = String(
    feature.properties?.highway || ""
  ).toLowerCase();

  if (highway.includes("footway")) return "Footways";
  if (highway.includes("path")) return "Paths";
  if (highway.includes("living_street")) return "Living streets";
  if (highway.includes("service")) return "Service roads";
  if (highway.includes("residential")) return "Residential roads";

  if (
    highway.includes("primary") ||
    highway.includes("secondary") ||
    highway.includes("tertiary")
  ) {
    return "Major roads";
  }

  return "Other";
}

function getInfrastructureStyle(feature) {
  const type = getInfrastructureType(feature);
  const category = CATEGORIES.find((item) => item.name === type);

  return {
    color: category?.color || "#94a3b8",
    weight: type === "Footways" || type === "Paths" ? 4 : 3,
    opacity: 0.9
  };
}

function calculateFeatureLengthMeters(feature) {
  const geometry = feature?.geometry;

  if (!geometry?.coordinates) return null;

  let lines = [];

  if (geometry.type === "LineString") {
    lines = [geometry.coordinates];
  } else if (geometry.type === "MultiLineString") {
