import type { Unit } from "@/services/api/units/units.types";

export interface UnitMapLocation {
  id: string;
  name: string;
  companyName: string;
  latitude: number;
  longitude: number;
  address: string | null;
  type: string;
  status: string;
  observations: string | null;
}

export function getValidCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): { latitude: number; longitude: number } | null {
  const isValid =
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;

  return isValid ? { latitude, longitude } : null;
}

function formatAddress(unit: Unit): string | null {
  const address = unit.address;
  if (!address) return null;

  const lines = [
    [address.street, address.number, address.complement]
      .filter((value) => value?.trim())
      .join(", "),
    address.neighborhood,
    [address.city, address.state].filter((value) => value?.trim()).join(" / "),
    address.zipCode ? `CEP ${address.zipCode}` : null,
  ].filter((value): value is string => Boolean(value?.trim()));

  return lines.length > 0 ? lines.join("\n") : null;
}

export function getUnitMapLocations(units: Unit[]): UnitMapLocation[] {
  return units.flatMap((unit) => {
    const address = unit.address;
    if (!address) return [];
    const coordinates = getValidCoordinates(address.latitude, address.longitude);
    if (!coordinates) return [];

    return [{
      id: unit.id,
      name: unit.name,
      companyName: unit.company.tradeName,
      ...coordinates,
      address: formatAddress(unit),
      type: unit.type,
      status: unit.status,
      observations: unit.observations,
    }];
  });
}
