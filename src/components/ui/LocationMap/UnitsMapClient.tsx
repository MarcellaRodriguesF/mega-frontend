"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

import type { UnitMapLocation } from "./units-map.data";
import styles from "./UnitsMap.module.css";

interface UnitsMapClientProps {
  locations: UnitMapLocation[];
  height: number | string;
}

const unitMarkerIcon = L.divIcon({
  className: styles.markerContainer,
  html: `<span class="${styles.markerPin}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 22s8-7.2 8-13A8 8 0 1 0 4 9c0 5.8 8 13 8 13Z" fill="white"/><circle cx="12" cy="9" r="3" fill="#046939"/></svg></span>`,
  iconSize: [34, 42],
  iconAnchor: [17, 40],
  popupAnchor: [0, -38],
});

function FitLocations({ locations }: { locations: UnitMapLocation[] }) {
  const map = useMap();
  const bounds = useMemo(
    () =>
      L.latLngBounds(
        locations.map(({ latitude, longitude }) => [latitude, longitude]),
      ),
    [locations],
  );

  useEffect(() => {
    if (locations.length === 1) {
      const [location] = locations;
      map.setView([location.latitude, location.longitude], 14, { animate: false });
      return;
    }

    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14, animate: false });
  }, [bounds, locations, map]);

  return null;
}

function UnitPopup({ location }: { location: UnitMapLocation }) {
  return (
    <div className={styles.popup}>
      <strong>{location.name}</strong>
      {location.companyName ? <span>{location.companyName}</span> : null}
      {location.address ? <span className={styles.popupAddress}>{location.address}</span> : null}
      <span className={styles.popupMeta}>
        {location.type} · {location.status}
      </span>
      {location.observations ? <span>{location.observations}</span> : null}
    </div>
  );
}

export default function UnitsMapClient({ locations, height }: UnitsMapClientProps) {
  const [firstLocation] = locations;

  return (
    <div className={styles.mapWrapper} style={{ height }}>
      <MapContainer
        center={[firstLocation.latitude, firstLocation.longitude]}
        zoom={14}
        scrollWheelZoom={false}
        className={styles.map}
      >
        <TileLayer
          attribution='&copy; <a href="https://stadiamaps.com/attribution/" target="_blank" rel="noreferrer">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
          url="https://tiles.stadiamaps.com/tiles/alidade_bright/{z}/{x}/{y}{r}.png"
          maxZoom={20}
        />
        <FitLocations locations={locations} />
        {locations.map((location) => (
          <Marker
            key={location.id}
            position={[location.latitude, location.longitude]}
            icon={unitMarkerIcon}
            title={location.name}
          >
            <Popup>
              <UnitPopup location={location} />
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
