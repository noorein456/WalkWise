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

function App() {
  const [network, setNetwork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

          <div className="legend">
            <h3>MAP LEGEND</h3>
            <div className="legend-item">
              <span className="legend-line mapped"></span>
              Mapped pedestrian segment
            </div>
            <div className="legend-item">
              <span className="legend-line unknown"></span>
              Accessibility not yet assessed
            </div>
          </div>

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
            </div>
            <span className="map-tag">OPENSTREETMAP DATA</span>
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
                  style={{
                    color: "#16866d",
                    weight: 3,
                    opacity: 0.85
                  }}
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
