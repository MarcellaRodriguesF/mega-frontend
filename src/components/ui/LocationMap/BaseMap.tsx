"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";

import { createMap, maplibregl, type MapLibreMap } from "@/services/maps/create-map";
import type { BaseMapProps, MapLocation } from "./map.types";
import { isValidMapLocation } from "./map.types";
import styles from "./LocationMap.module.css";

export type { MapLocation } from "./map.types";

const PIN_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-7.2 8-13A8 8 0 1 0 4 9c0 5.8 8 13 8 13Z" fill="white"/><circle cx="12" cy="9" r="3" fill="currentColor"/></svg>';

/** Conteúdo do balão: só textContent, nunca HTML vindo do cadastro. */
function popupContent(location: MapLocation) {
  const details = document.createElement("div");
  details.className = styles.popup;
  const title = document.createElement("strong");
  title.textContent = location.name;
  details.append(title);
  [location.address, location.description]
    .filter((value): value is string => Boolean(value?.trim()))
    .forEach((value) => {
      const line = document.createElement("span");
      line.textContent = value;
      details.append(line);
    });
  return details;
}

function pinElement(location: MapLocation) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = styles.pin;
  button.setAttribute("aria-label", `Ver detalhes de ${location.name}`);
  button.title = location.name;
  button.innerHTML = PIN_SVG; // SVG estático do próprio código.
  return button;
}

/**
 * Mapa simples de locais (endereço da unidade e afins), em MapLibre com a
 * fonte configurada em services/maps. Substitui o antigo Google Maps.
 */
export default function BaseMap({
  locations,
  initialCenter,
  initialZoom = 5,
  height = 290,
  className,
}: BaseMapProps) {
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const initialRef = useRef({ initialCenter, initialZoom });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validLocations = useMemo(() => locations.filter(isValidMapLocation), [locations]);

  useEffect(() => {
    const element = mapElementRef.current;
    if (!element) return;
    const { initialCenter: center, initialZoom: zoom } = initialRef.current;
    const map = createMap({
      container: element,
      cooperativeGestures: true,
      ...(center ? { center: [center.lng, center.lat] as [number, number], zoom } : {}),
      onSourceError: setError,
    });
    mapRef.current = map;
    setReady(true);
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const markers = validLocations.map((location) =>
      new maplibregl.Marker({ element: pinElement(location), anchor: "bottom" })
        .setLngLat([location.longitude, location.latitude])
        .setPopup(new maplibregl.Popup({ offset: 30, maxWidth: "280px" }).setDOMContent(popupContent(location)))
        .addTo(map),
    );

    if (validLocations.length === 1) {
      const [location] = validLocations;
      map.jumpTo({ center: [location.longitude, location.latitude], zoom: initialZoom > 12 ? initialZoom : 14 });
    } else if (validLocations.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      validLocations.forEach((location) => bounds.extend([location.longitude, location.latitude]));
      map.fitBounds(bounds, { padding: 48, maxZoom: 15, animate: false });
    }

    return () => markers.forEach((marker) => marker.remove());
  }, [validLocations, initialZoom, ready]);

  return (
    <div className={classNames(styles.mapShell, className)}>
      <div className={styles.mapWrapper} style={{ height }}>
        <div ref={mapElementRef} className={styles.map} aria-label="Mapa de locais cadastrados" />
        {validLocations.length === 0 ? (
          <div className={styles.emptyOverlay}>Nenhum local com coordenadas válidas cadastrado.</div>
        ) : null}
        {error ? (
          <div className={styles.emptyOverlay} role="alert">
            {error}
          </div>
        ) : null}
      </div>
    </div>
  );
}
