"use client";

import GoogleMap from "./GoogleMap";

interface LocationMapClientProps {
  latitude: number;
  longitude: number;
  name: string;
  location?: string | null;
}

export default function LocationMapClient({ latitude, longitude, name, location }: LocationMapClientProps) {
  return (
    <GoogleMap
      locations={[{ id: name, name, address: location ?? undefined, latitude, longitude }]}
      initialCenter={{ lat: latitude, lng: longitude }}
      initialZoom={14}
    />
  );
}
