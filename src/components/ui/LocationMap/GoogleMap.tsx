"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";

import { loadGoogleMaps, getGoogleMapsMapId } from "@/services/google-maps/google-maps-loader";
import type { GoogleMapProps } from "./map.types";
import { isValidMapLocation } from "./map.types";
import styles from "./LocationMap.module.css";

export type { MapLocation } from "./map.types";

const DEFAULT_CENTER: google.maps.LatLngLiteral = { lat: -14.235, lng: -51.9253 };

function clearMarkers(
  markers: Array<google.maps.marker.AdvancedMarkerElement | google.maps.Marker>,
  cleanupListeners: Array<() => void>,
) {
  cleanupListeners.forEach((cleanup) => cleanup());
  cleanupListeners.length = 0;

  markers.forEach((marker) => {
    if ("setMap" in marker) marker.setMap(null);
    else marker.map = null;
  });
  markers.length = 0;
}

export default function GoogleMap({
  locations,
  initialCenter = DEFAULT_CENTER,
  initialZoom = 5,
  height = 290,
  className,
}: GoogleMapProps) {
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const initialCenterRef = useRef(initialCenter);
  const markersRef = useRef<Array<google.maps.marker.AdvancedMarkerElement | google.maps.Marker>>([]);
  const markerListenerCleanupRef = useRef<Array<() => void>>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const validLocations = useMemo(() => locations.filter(isValidMapLocation), [locations]);

  useEffect(() => {
    let cancelled = false;
    const markers = markersRef.current;
    const markerListenerCleanup = markerListenerCleanupRef.current;

    async function initializeMap() {
      try {
        const { maps } = await loadGoogleMaps();
        if (cancelled || !mapElementRef.current || mapRef.current) return;

        mapRef.current = new maps.Map(mapElementRef.current, {
          center: initialCenterRef.current,
          zoom: initialZoom,
          mapId: getGoogleMapsMapId() || undefined,
          mapTypeId: "roadmap",
          zoomControl: true,
          mapTypeControl: true,
          streetViewControl: true,
          fullscreenControl: true,
        });
        infoWindowRef.current = new maps.InfoWindow();
        setIsLoading(false);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Não foi possível carregar o Google Maps.");
          setIsLoading(false);
        }
      }
    }

    void initializeMap();

    return () => {
      cancelled = true;
      clearMarkers(markers, markerListenerCleanup);
      infoWindowRef.current?.close();
      mapRef.current = null;
    };
  }, [initialZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = markersRef.current;
    const markerListenerCleanup = markerListenerCleanupRef.current;
    const initialLatitude = initialCenter.lat;
    const initialLongitude = initialCenter.lng;

    clearMarkers(markers, markerListenerCleanup);
    if (validLocations.length === 0) {
      map.setCenter({ lat: initialLatitude, lng: initialLongitude });
      map.setZoom(initialZoom);
      return;
    }

    const bounds = new google.maps.LatLngBounds();
    const mapId = getGoogleMapsMapId();

    validLocations.forEach((location) => {
      const position = { lat: location.latitude, lng: location.longitude };
      bounds.extend(position);
      let marker: google.maps.marker.AdvancedMarkerElement | google.maps.Marker;

      const handleMarkerClick = () => {
        const details = document.createElement("div");
        details.style.whiteSpace = "pre-line";
        details.style.lineHeight = "1.5";
        details.style.padding = "4px 2px";
        const title = document.createElement("strong");
        title.textContent = location.name;
        details.append(title);
        [location.address, location.description]
          .filter((value): value is string => Boolean(value?.trim()))
          .forEach((value) => {
            const line = document.createElement("div");
            line.textContent = value;
            details.append(line);
          });
        infoWindowRef.current?.setContent(details);
        infoWindowRef.current?.open({ map, anchor: marker });
      };

      if (mapId) {
        const advancedMarker = new google.maps.marker.AdvancedMarkerElement({
          map,
          position,
          title: location.name,
          gmpClickable: true,
        });
        advancedMarker.addEventListener("gmp-click", handleMarkerClick);
        marker = advancedMarker;
        markerListenerCleanup.push(() =>
          advancedMarker.removeEventListener("gmp-click", handleMarkerClick),
        );
      } else {
        const legacyMarker = new google.maps.Marker({ map, position, title: location.name });
        const listener = legacyMarker.addListener("click", handleMarkerClick);
        marker = legacyMarker;
        markerListenerCleanup.push(() => listener.remove());
      }

      markers.push(marker);
    });

    if (validLocations.length === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(initialZoom > 12 ? initialZoom : 14);
    } else {
      map.fitBounds(bounds, 48);
    }

    return () => {
      clearMarkers(markers, markerListenerCleanup);
    };
  }, [validLocations, initialCenter, initialZoom, isLoading]);

  if (error) {
    return (
      <div className={classNames(styles.state, className)} role="alert" style={{ minHeight: height }}>
        <strong>Mapa indisponível</strong>
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className={classNames(styles.mapShell, className)}>
      <div className={styles.mapWrapper} style={{ height }}>
        <div ref={mapElementRef} className={styles.map} aria-label="Mapa de locais cadastrados" />
        {isLoading ? <div className={styles.loading}>Carregando mapa...</div> : null}
        {!isLoading && validLocations.length === 0 ? (
          <div className={styles.emptyOverlay}>Nenhum local com coordenadas válidas cadastrado.</div>
        ) : null}
      </div>
    </div>
  );
}
