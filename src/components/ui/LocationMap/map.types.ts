export interface MapLocation {
  id: string;
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  description?: string;
}

export interface GoogleMapProps {
  locations: MapLocation[];
  initialCenter?: google.maps.LatLngLiteral;
  initialZoom?: number;
  height?: number | string;
  className?: string;
}

export function isValidMapLocation(location: MapLocation): boolean {
  return (
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    Math.abs(location.latitude) <= 90 &&
    Math.abs(location.longitude) <= 180
  );
}
