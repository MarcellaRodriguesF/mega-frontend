import type {
  MapActivity,
  MapImplementation,
  MapUnit,
  OperationalMapData,
} from "@/services/api/operational-map/operational-map.types";

export type MapLayer = "units" | "implementations" | "activities";
export type LayerVisibility = Record<MapLayer, boolean>;

/**
 * Um ponto do mapa por unidade: implantações e atividades herdam a posição da
 * unidade (regra do backend), então registros da mesma unidade são agrupados
 * em um único marcador, sem sobreposição e sem deslocar coordenadas.
 */
export interface LocationGroup {
  key: string;
  latitude: number;
  longitude: number;
  name: string;
  companyName: string | null;
  unit: MapUnit | null;
  implementations: MapImplementation[];
  activities: MapActivity[];
  overdueImplementations: number;
  overdueActivities: number;
  blockedActivities: number;
}

export function buildLocationGroups(data: OperationalMapData | undefined, visible: LayerVisibility): LocationGroup[] {
  if (!data) return [];
  const groups = new Map<string, LocationGroup>();

  const groupFor = (unitId: string, latitude: number, longitude: number, name: string | null, companyName: string | null) => {
    let group = groups.get(unitId);
    if (!group) {
      group = {
        key: unitId,
        latitude,
        longitude,
        name: name ?? "Unidade",
        companyName,
        unit: null,
        implementations: [],
        activities: [],
        overdueImplementations: 0,
        overdueActivities: 0,
        blockedActivities: 0,
      };
      groups.set(unitId, group);
    }
    return group;
  };

  if (visible.units) {
    for (const unit of data.units) {
      const group = groupFor(unit.id, unit.latitude, unit.longitude, unit.name, unit.companyName);
      group.unit = unit;
      group.name = unit.name;
      group.companyName = unit.companyName;
    }
  }
  if (visible.implementations) {
    for (const item of data.implementations) {
      if (item.location.issue !== null) continue;
      const group = groupFor(item.location.unitId, item.location.latitude, item.location.longitude, item.unitName, item.companyName);
      group.implementations.push(item);
      if (item.deadlineStatus === "OVERDUE") group.overdueImplementations += 1;
    }
  }
  if (visible.activities) {
    for (const item of data.activities) {
      if (item.location.issue !== null) continue;
      const group = groupFor(item.location.unitId, item.location.latitude, item.location.longitude, item.unitName, item.companyName);
      group.activities.push(item);
      if (item.deadlineStatus === "OVERDUE") group.overdueActivities += 1;
      if (item.blocked) group.blockedActivities += 1;
    }
  }

  return [...groups.values()]
    .filter((group) => group.unit || group.implementations.length || group.activities.length)
    .sort((left, right) => left.name.localeCompare(right.name, "pt-BR"));
}

/** Registros das camadas visíveis que não têm posição confiável. */
export function unlocatedRecords(data: OperationalMapData | undefined, visible: LayerVisibility) {
  if (!data) return { implementations: [], activities: [], total: 0 };
  const implementations = visible.implementations ? data.implementations.filter((item) => item.location.issue !== null) : [];
  const activities = visible.activities ? data.activities.filter((item) => item.location.issue !== null) : [];
  return { implementations, activities, total: implementations.length + activities.length };
}

export function hasAlerts(group: LocationGroup) {
  return group.overdueImplementations + group.overdueActivities + group.blockedActivities > 0;
}

export interface ClusterInput {
  x: number;
  y: number;
}

export interface Cluster<T extends ClusterInput> {
  x: number;
  y: number;
  members: T[];
}

/**
 * Agrupamento guloso em pixels de tela: um ponto entra no primeiro grupo cujo
 * centro está a até `radius` px. Determinístico para a mesma entrada.
 */
export function clusterPoints<T extends ClusterInput>(points: readonly T[], radius: number): Cluster<T>[] {
  const clusters: Cluster<T>[] = [];
  const radiusSquared = radius * radius;
  for (const point of points) {
    const target = clusters.find((cluster) => {
      const dx = cluster.x - point.x;
      const dy = cluster.y - point.y;
      return dx * dx + dy * dy <= radiusSquared;
    });
    if (!target) {
      clusters.push({ x: point.x, y: point.y, members: [point] });
      continue;
    }
    target.members.push(point);
    const count = target.members.length;
    target.x += (point.x - target.x) / count;
    target.y += (point.y - target.y) / count;
  }
  return clusters;
}
