
import React from "react";
import L from "leaflet";
import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  ZoomControl,
  useMap
} from "react-leaflet";

import "./App.css";

// Automatically fit the map to the pedestrian network
function FitMapToNetwork({ network }) {
  const map = useMap();

  useEffect(() => {
    if (!network || !network.features?.length) return;

    const bounds = L.geoJSON(network).getBounds();

    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [30, 30],
        maxZoom: 17
      });
    }
  }, [network, map]);

  return null;
}

// Assign colours based on infrastructure type
function getInfrastructureStyle(feature) {
  const highway = String(
    feature.properties?.highway || ""
  ).toLowerCase();

  if (highway.includes("footway")) {
    return { color: "#16a36a", weight: 4, opacity: 0.9 };
  }

  if (highway.includes("path")) {
    return { color: "#2496d8", weight: 4, opacity: 0.9 };
  }

  if (highway.includes("living_street")) {
    return { color: "#9b72cf", weight: 3, opacity: 0.85 };
  }

  if (highway.includes("service")) {
    return { color: "#e5a33d", weight: 3, opacity: 0.85 };
  }

  if (highway.includes("residential")) {
    return { color: "#64748b", weight: 3, opacity: 0.8 };
  }

  if (
    highway.includes("primary") ||
    highway.includes("secondary") ||
    highway.includes("tertiary")
  ) {
    return { color: "#d97757", weight: 3, opacity: 0.85 };
  }

  return { color: "#94a3b8", weight: 2, opacity: 0.7 };
}

function App() {
  const [network, setNetwork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch pedestrian network from the backend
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

  // Total number of pedestrian segments
  const segmentCount = network?.features?.length ?? 0;

  // Calculate infrastructure category counts
  const infrastructureCounts =
    network?.features?.reduce((counts, feature) => {
      const highway = String(
        feature.properties?.highway || ""
      ).toLowerCase();

      let type = "Other";

      if (highway.includes("footway")) {
        type = "Footways";
      } else if (highway.includes("path")) {
        type = "Paths";
      } else if (highway.includes("living_street")) {
        type = "Living streets";
      } else if (highway.includes("service")) {
        type = "Service roads";
      } else if (highway.includes("residential")) {
        type = "Residential roads";
      } else if (
        highway.includes("primary") ||
        highway.includes("secondary") ||
        highway.includes("tertiary")
      ) {
        type = "Major roads";
      }

      counts[type] = (counts[type] || 0) + 1;

      return counts;
    }, {}) ?? {};

  // Accessibility attributes to analyse
  const accessibilityAttributes = [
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

  // Calculate data coverage for each accessibility attribute
  const accessibilityCoverage = accessibilityAttributes.map(
    (attribute) => {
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
    }
  );

  return (
    <main className="app-shell">

      {/* Top navigation */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">W</div>

          <div>
            <h1>
              walkwise<span>.</span>
            </h1>

            <p>KNOW THE PATH. WALK WITH CONFIDENCE.</p>
          </div>
        </div>

        <div className="location-status">
          <span className="status-dot"></span>
          INDIRANAGAR, BENGALURU
        </div>
      </header>

      <section className="dashboard">

        {/* Sidebar */}
        <aside className="sidebar">

          <div className="eyebrow">
            PEDESTRIAN INTELLIGENCE
          </div>

          <h2>
            Every path<br />
            has a story.
          </h2>

          <p className="intro">
            Explore mapped pedestrian infrastructure.
            Discover what is known about the paths around you.
          </p>

          {/* Total mapped segments */}
          <div className="data-card">
            <span className="card-label">
              MAPPED PEDESTRIAN SEGMENTS
            </span>

            <strong>
              {loading ? "—" : segmentCount.toLocaleString()}
            </strong>

            <span className="card-caption">
              Retrieved from OpenStreetMap
            </span>
          </div>

          {/* Infrastructure breakdown */}
          <div className="infrastructure-stats">
            <h3>INFRASTRUCTURE BREAKDOWN</h3>

            {Object.entries(infrastructureCounts).map(
              ([type, count]) => (
                <div
                  key={type}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "9px 0",
                    borderBottom: "1px solid rgba(255,255,255,0.1)"
                  }}
                >
                  <span>{type}</span>
                  <strong>{count.toLocaleString()}</strong>
                </div>
              )
            )}
          </div>

          {/* Accessibility data coverage */}
          <div className="accessibility-coverage">
            <h3>ACCESSIBILITY DATA COVERAGE</h3>

            <p>
              Percentage of pedestrian segments with recorded
              information. Missing data does not mean inaccessible.
            </p>

            {accessibilityCoverage.map((item) => (
              <div
                key={item.attribute}
                style={{ marginBottom: "16px" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "6px",
                    fontSize: "13px"
                  }}
                >
                  <span>
                    {item.attribute
                      .replace("_", " ")
                      .toUpperCase()}
                  </span>

                  <strong>{item.percentage}%</strong>
                </div>

                <div
                  style={{
                    height: "7px",
                    background: "#e5eae7",
                    borderRadius: "10px",
                    overflow: "hidden"
                  }}
                >
                  <div
                    style={{
                      width: `${item.percentage}%`,
                      height: "100%",
                      background: "#16866d",
                      borderRadius: "10px"
                    }}
                  />
                </div>

                <small style={{ color: "#718078" }}>
                  {item.recorded} recorded · {item.missing} missing
                </small>
              </div>
            ))}
          </div>

          {/* Infrastructure distribution - outside the coverage loop */}
          <div className="distribution-chart">
            <h3>INFRASTRUCTURE DISTRIBUTION</h3>

            <p>
              Share of mapped pedestrian segments by
              infrastructure type.
            </p>

            {Object.entries(infrastructureCounts).map(
              ([type, count]) => {
                const percentage =
                  segmentCount > 0
                    ? (count / segmentCount) * 100
                    : 0;

                return (
                  <div
                    key={type}
                    style={{ marginBottom: "18px" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "6px",
                        fontSize: "13px"
                      }}
                    >
                      <span>{type}</span>

                      <strong>
                        {percentage.toFixed(1)}%
                      </strong>
                    </div>

                    <div
                      style={{
                        height: "10px",
                        background: "#e5eae7",
                        borderRadius: "10px",
                        overflow: "hidden"
                      }}
                    >
                      <div
                        style={{
                          width: `${percentage}%`,
                          height: "100%",
                          background: "#16866d",
                          borderRadius: "10px"
                        }}
                      />
                    </div>

                    <small style={{ color: "#718078" }}>
                      {count.toLocaleString()} segments
                    </small>
                  </div>
                );
              }
            )}
          </div>

          {/* Map legend */}
          <div className="legend">
            <h3>INFRASTRUCTURE TYPES</h3>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#16a36a" }}
              ></span>
              Footways
            </div>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#2496d8" }}
              ></span>
              Paths
            </div>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#9b72cf" }}
              ></span>
              Living streets
            </div>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#e5a33d" }}
              ></span>
              Service roads
            </div>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#64748b" }}
              ></span>
              Residential roads
            </div>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#d97757" }}
              ></span>
              Primary / secondary / tertiary roads
            </div>

            <div className="legend-item">
              <span
                className="legend-line"
                style={{ background: "#94a3b8" }}
              ></span>
              Other infrastructure
            </div>
          </div>

          {/* Data transparency notice */}
          <div className="notice">
            <strong>Data transparency</strong>

            <p>
              A mapped path is not necessarily an accessible path.
              Accessibility conditions have not yet been independently
              verified.
            </p>
          </div>

        </aside>

        {/* Map section */}
        <section className="map-section">

          <div className="map-heading">
            <div>
              <span className="eyebrow">
                LIVE NETWORK VIEW
              </span>

              <h2>Explore the streets</h2>
            </div>

            <span className="map-tag">
              OPENSTREETMAP DATA
            </span>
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

            <MapContainer
              center={[12.9716, 77.6412]}
              zoom={15}
              zoomControl={false}
              dragging={true}
              touchZoom={true}
              scrollWheelZoom={true}
              doubleClickZoom={true}
              keyboard={true}
              className="walkwise-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <ZoomControl position="bottomright" />

              <FitMapToNetwork network={network} />

              {network && (
                <GeoJSON
                  key={segmentCount}
                  data={network}
                  style={getInfrastructureStyle}
                />
              )}
            </MapContainer>

          </div>
        </section>

      </section>
    </main>
  );
}

export default App;
