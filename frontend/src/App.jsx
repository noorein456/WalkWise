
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
                            </div>

              <span className="visible-count">
                {visibleSegmentCount.toLocaleString()}{" "}
                <span>visible segments</span>
              </span>
            </div>

            <div className="filter-actions">
              <button type="button" onClick={showAllCategories}>
                Show all
              </button>
              <button type="button" onClick={clearCategories}>
                Clear all
              </button>
            </div>

            <div className="filter-list">
              {CATEGORIES.map((category) => {
                const active = selectedTypes.includes(category.name);

                return (
                  <button
                    type="button"
                    key={category.name}
                    className={`filter-chip ${active ? "active" : ""}`}
                    onClick={() => toggleCategory(category.name)}
                    aria-pressed={active}
                  >
                    <span
                      className="filter-chip-dot"
                      style={{ background: category.color }}
                    />
                    {category.name}
                    <span className="filter-chip-count">
                      {infrastructureCounts[category.name] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="map-wrapper">
            {loading && (
              <div className="map-message">
                Loading pedestrian network...
              </div>
            )}

            {error && (
              <div className="map-message error">
                {error}
                <p>Make sure the Walkwise backend is running.</p>
              </div>
            )}

            {!loading && !error && visibleSegmentCount === 0 && (
              <div className="map-message">
                No infrastructure categories selected.
                <p>Choose a category above or select Show all.</p>
              </div>
            )}



            <MapContainer
              center={[12.9716, 77.6412]}
              zoom={15}
              zoomControl={false}
              dragging={true}
              scrollWheelZoom={true}
              doubleClickZoom={true}
              className="walkwise-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <ZoomControl position="bottomright" />

              <FitMapToNetwork network={network} />

              {filteredFeatures && visibleSegmentCount > 0 && (
                <GeoJSON
                  key={selectedTypes.join("|")}
                  data={filteredFeatures}
                  style={getInfrastructureStyle}
                  onEachFeature={handleEachFeature}
                />
              )}
            </MapContainer>
          </div>

          {/* Selected segment details */}
          {selectedSegment && (
            <section className="segment-inspector">
              <div className="inspector-header">
                <div>
                  <span className="section-kicker">SEGMENT DETAILS</span>
                  <h3>
                    {selectedProperties.name || "Unnamed pedestrian segment"}
                  </h3>
                  <p>
                    {getInfrastructureType(selectedSegment)} · OpenStreetMap
                    feature
                  </p>
                </div>

                <button
                  type="button"
                  className="inspector-close"
                  onClick={() => setSelectedSegment(null)}
                  aria-label="Close segment details"
                >
                  ×
                </button>
              </div>

              <div className="inspector-grid">
                {INSPECTOR_ATTRIBUTES.map((attribute) => {
                  const sourceValue = selectedProperties[attribute.key];
                  const value =
                    attribute.key === "length" &&
                    (sourceValue === null ||
                      sourceValue === undefined ||
                      String(sourceValue).trim() === "")
                      ? calculateFeatureLengthMeters(selectedSegment)
                      : sourceValue;

                  const isMissing =
                    value === null ||
                    value === undefined ||
                    String(value).trim() === "";

                  return (
                    <div
                      className={`inspector-field ${isMissing ? "is-missing" : ""}`}
                      key={attribute.key}
                    >
                      <span>{attribute.label}</span>
                      <strong>
                        {formatInspectorValue(value, attribute.unit)}
                      </strong>
                    </div>
                  );
                })}
              </div>

              <div className="inspector-note">
                <strong>Important:</strong> These details reflect information
                recorded in OpenStreetMap. "Not recorded" means the dataset
                does not contain that attribute; it does not indicate that
                the segment is inaccessible or accessible.
              </div>
            </section>
          )}

          <div className="map-footer">
            <span>
              <span className="footer-status-dot"></span>
              Network data loaded
            </span>
            <span>Source: OpenStreetMap</span>
            <span>{segmentCount.toLocaleString()} total segments</span>
          </div>
        </section>
      </section>
    </main>
  );
}

export default App;
