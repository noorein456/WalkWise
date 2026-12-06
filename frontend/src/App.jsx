import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  ZoomControl,
  CircleMarker,
  Polyline,
  useMap,
  useMapEvents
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
    lines = geometry.coordinates;
  } else {
    return null;
  }

  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadiusMeters = 6371000;
  let totalMeters = 0;
  let hasValidSegment = false;

  lines.forEach((coordinates) => {
    for (let index = 1; index < coordinates.length; index += 1) {
      const previous = coordinates[index - 1];
      const current = coordinates[index];

      if (
        !Array.isArray(previous) ||
        !Array.isArray(current) ||
        !Number.isFinite(previous[0]) ||
        !Number.isFinite(previous[1]) ||
        !Number.isFinite(current[0]) ||
        !Number.isFinite(current[1])
      ) {
        continue;
      }

      const [longitude1, latitude1] = previous;
      const [longitude2, latitude2] = current;

      const latitudeDifference = toRadians(latitude2 - latitude1);
      const longitudeDifference = toRadians(longitude2 - longitude1);

      const haversine =
        Math.sin(latitudeDifference / 2) ** 2 +
        Math.cos(toRadians(latitude1)) *
          Math.cos(toRadians(latitude2)) *
          Math.sin(longitudeDifference / 2) ** 2;

      const angularDistance =
        2 *
        Math.atan2(
          Math.sqrt(haversine),
          Math.sqrt(1 - haversine)
        );

      totalMeters += earthRadiusMeters * angularDistance;
      hasValidSegment = true;
    }
  });

  return hasValidSegment ? Number(totalMeters.toFixed(1)) : null;
}

function formatInspectorValue(value, unit) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return "Not recorded";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  // Format all metre measurements to one decimal place.
  if (unit === "m" && Number.isFinite(Number(value))) {
    return `${Number(value).toFixed(1)} m`;
  }

  return unit ? `${value} ${unit}` : String(value);
}
function FitMapToNetwork({ network }) {
  const map = useMap();

  useEffect(() => {
    if (!network?.features?.length) return;

    const bounds = L.geoJSON(network).getBounds();

    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [35, 35],
        maxZoom: 17
      });
    }
  }, [network, map]);

  return null;
}

function MapClickHandler({ enabled, onMapClick }) {
  useMapEvents({
    click(event) {
      if (enabled) {
        onMapClick({
          lat: event.latlng.lat,
          lon: event.latlng.lng
        });
      }
    }
  });

  return null;
}

function App() {
  const [network, setNetwork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSegment, setSelectedSegment] = useState(null);
  // Route selection and calculation
  const [routeSelectionMode, setRouteSelectionMode] = useState(false);
  const [routeStart, setRouteStart] = useState(null);
  const [routeEnd, setRouteEnd] = useState(null);
  const [routeData, setRouteData] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");

  const [selectedTypes, setSelectedTypes] = useState(
    CATEGORIES.map((category) => category.name)
  );

  useEffect(() => {
    fetch("http://127.0.0.1:8000/api/network")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load pedestrian network.");
        }
        return response.json();
      })
      .then((data) => {
        setNetwork(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const segmentCount = network?.features?.length ?? 0;

  const infrastructureCounts = useMemo(() => {
    const counts = {};

    CATEGORIES.forEach((category) => {
      counts[category.name] = 0;
    });

    if (network?.features) {
      network.features.forEach((feature) => {
        const type = getInfrastructureType(feature);

        if (counts[type] !== undefined) {
          counts[type] += 1;
        }
      });
    }

    return counts;
  }, [network]);

  const filteredFeatures = useMemo(() => {
    if (!network) return null;
    
    return {
      ...network,
      features: network.features.filter((feature) =>
        selectedTypes.includes(getInfrastructureType(feature))
      )
    };
  }, [network, selectedTypes]);

  const visibleSegmentCount =
    filteredFeatures?.features?.length ?? 0;

  const accessibilityCoverage = useMemo(() => {
    return ACCESSIBILITY_ATTRIBUTES.map((attribute) => {
      const recorded =
        network?.features?.filter((feature) => {
          const value = feature.properties?.[attribute];

          return (
            value !== null &&
            value !== undefined &&
            String(value).trim() !== ""
          );
        }).length ?? 0;

      return {
        attribute,
        recorded,
        missing: segmentCount - recorded,
        percentage:
          segmentCount > 0
            ? ((recorded / segmentCount) * 100).toFixed(1)
            : "0.0"
      };
    });
  }, [network, segmentCount]);

  const toggleCategory = (categoryName) => {
    setSelectedTypes((current) =>
      current.includes(categoryName)
        ? current.filter((name) => name !== categoryName)
        : [...current, categoryName]
    );

    setSelectedSegment(null);
  };

  const showAllCategories = () => {
    setSelectedTypes(CATEGORIES.map((category) => category.name));
    setSelectedSegment(null);
  };

  const clearCategories = () => {
    setSelectedTypes([]);
    setSelectedSegment(null);
  };

  // Attach a click handler to every displayed GeoJSON segment.
  const handleEachFeature = (feature, layer) => {
    layer.on({
      click: () => {
        setSelectedSegment(feature);
      }
    });
  };

  const handleMapClick = (location) => {
  if (!routeSelectionMode) return;

  if (!routeStart) {
    setRouteStart(location);
    setRouteEnd(null);
    setRouteData(null);
    setRouteError("");
    return;
  }

  if (!routeEnd) {
    setRouteEnd(location);
    setRouteSelectionMode(false);
  }
};
  

  const selectedProperties = selectedSegment?.properties || {};

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">W</div>
          <div>
            <h1>walkwise<span>.</span></h1>
            <p>KNOW THE PATH. WALK WITH CONFIDENCE.</p>
          </div>
        </div>

        <div className="location-status">
          <span className="status-dot"></span>
          INDIRANAGAR, BENGALURU
        </div>
      </header>

      <section className="dashboard">
        <aside className="sidebar">
          <div className="eyebrow">PEDESTRIAN INTELLIGENCE</div>

          <h2>Every path<br />has a story.</h2>

          <p className="intro">
            Explore mapped pedestrian infrastructure.
            Discover what is known about the paths around you.
          </p>

          <div className="data-card">
            <span className="card-label">MAPPED PEDESTRIAN SEGMENTS</span>
            <strong>{loading ? "—" : segmentCount.toLocaleString()}</strong>
            <span className="card-caption">
              Retrieved from OpenStreetMap
            </span>
          </div>

          <section className="analytics-section">
            <div className="section-heading">
              <span className="section-kicker">NETWORK OVERVIEW</span>
              <h3>Infrastructure breakdown</h3>
            </div>

            <div className="breakdown-list">
              {CATEGORIES.map((category) => (
                <div className="breakdown-row" key={category.name}>
                  <span
                    className="category-dot"
                    style={{ background: category.color }}
                  />
                  <span>{category.name}</span>
                  <strong>
                    {(infrastructureCounts[category.name] || 0).toLocaleString()}
                  </strong>
                </div>
              ))}
            </div>
          </section>

          <section className="analytics-section">
            <div className="section-heading">
              <span className="section-kicker">DATA QUALITY</span>
              <h3>Accessibility data coverage</h3>
            </div>

            <p className="section-description">
              Recorded information across mapped pedestrian segments.
              Missing information does not mean inaccessible.
            </p>

            <div className="coverage-list">
              {accessibilityCoverage.map((item) => (
                <div className="coverage-item" key={item.attribute}>
                  <div className="coverage-heading">
                    <span>{item.attribute.replace("_", " ")}</span>
                    <strong>{item.percentage}%</strong>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>

                  <small>
                    {item.recorded.toLocaleString()} recorded ·{" "}
                    {item.missing.toLocaleString()} missing
                  </small>
                </div>
              ))}
            </div>
          </section>

          <section className="analytics-section">
            <div className="section-heading">
              <span className="section-kicker">NETWORK COMPOSITION</span>
              <h3>Infrastructure distribution</h3>
            </div>

              <div className="distribution-list">
              {CATEGORIES.map((category) => {
                const count = infrastructureCounts[category.name] || 0;
                const percentage =
                  segmentCount > 0 ? (count / segmentCount) * 100 : 0;

                return (
                  <div className="distribution-item" key={category.name}>
                    <div className="distribution-heading">
                       <span>{category.name}</span>
                      <strong>{percentage.toFixed(1)}%</strong>
                    </div>

                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${percentage}%`,
                          background: category.color
                        }}
                      />
                    </div>

                    <small>{count.toLocaleString()} segments</small>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="legend-section">
            <div className="section-heading">
              <span className="section-kicker">MAP REFERENCE</span>
              <h3>Infrastructure types</h3>
            </div>

            {CATEGORIES.map((category) => (
              <div className="legend-item" key={category.name}>
                <span
                  className="legend-line"
                  style={{ background: category.color }}
                />
                {category.name}
              </div>
            ))}
          </section>

          <div className="notice">
            <strong>Data transparency</strong>
            <p>
              A mapped path is not necessarily an accessible path.
              Accessibility conditions have not yet been independently
              verified.
            </p>
          </div>
        </aside>

        <section className="map-section">
          <div className="map-heading">
            <div>
              <span className="eyebrow">LIVE NETWORK VIEW</span>
              <h2>Explore the streets</h2>
              <p>Filter the pedestrian network by infrastructure type.</p>
            </div>

            <span className="map-tag">OPENSTREETMAP DATA</span>
          </div>

          <div className="map-toolbar">
            <div className="filter-heading">
              <div>
                <span className="section-kicker">MAP FILTERS</span>
                <strong>Infrastructure categories</strong>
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
            
                           
