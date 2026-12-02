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
