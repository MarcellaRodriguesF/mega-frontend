"use client";

import BaseMap from "./BaseMap";

interface LocationMapClientProps {
  latitude: number;
  longitude: number;
  name: string;
  location?: string | null;
}

export default function LocationMapClient({ latitude, longitude, name, location }: LocationMapClientProps) {
  return (
    <BaseMap
      locations={[{ id: name, name, address: location ?? undefined, latitude, longitude }]}
      initialCenter={{ lat: latitude, lng: longitude }}
      initialZoom={14}
    />
  );
}
