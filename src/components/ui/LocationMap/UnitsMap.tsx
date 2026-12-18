"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";

import type { Unit } from "@/services/api/units/units.types";
import { getUnitMapLocations } from "./units-map.data";
import type { MapLocation } from "./map.types";
import styles from "./UnitsMap.module.css";

interface UnitsMapProps {
  units: Unit[];
  isLoading?: boolean;
  height?: number | string;
}

const GoogleMap = dynamic(() => import("./GoogleMap"), {
  ssr: false,
  loading: () => <div className={styles.loading}>Carregando mapa...</div>,
});

export default function UnitsMap({
  units,
  isLoading = false,
  height = "min(420px, 60vh)",
}: UnitsMapProps) {
  const locations = useMemo(() => getUnitMapLocations(units), [units]);
  const mapLocations = useMemo<MapLocation[]>(
    () =>
      locations.map((location) => ({
        id: location.id,
        name: location.name,
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address ?? undefined,
        description: [
          location.companyName ? `Empresa: ${location.companyName}` : null,
          location.type ? `Tipo: ${location.type}` : null,
          location.status ? `Status: ${location.status}` : null,
          location.observations ? `Observações: ${location.observations}` : null,
        ]
          .filter((value): value is string => Boolean(value))
          .join("\n"),
      })),
    [locations],
  );
  const initialCenter = useMemo(
    () => ({
      lat: mapLocations[0]?.latitude ?? 0,
      lng: mapLocations[0]?.longitude ?? 0,
    }),
    [mapLocations],
  );

  if (isLoading) {
    return <div className={styles.loading} style={{ minHeight: height }}>Carregando unidades...</div>;
  }

  if (locations.length === 0) {
    return (
      <div className={styles.empty} style={{ minHeight: height }}>
        <strong>Nenhuma unidade com localização válida</strong>
        <span>Cadastre latitude e longitude no endereço das unidades para exibi-las no mapa.</span>
      </div>
    );
  }

  return (
    <GoogleMap
      locations={mapLocations}
      initialCenter={initialCenter}
      initialZoom={14}
      height={height}
    />
  );
}
