"use client";

import { useEffect, useRef, useState } from "react";

import { createMap, maplibregl, type MapLibreMap } from "@/services/maps/create-map";
import { BRAZIL_CENTER, BRAZIL_ZOOM } from "@/services/maps/map-style";
import { clusterPoints, hasAlerts, type LocationGroup } from "./map-model";
import { ACTIVITY_ICON, IMPLEMENTATION_ICON, UNIT_ICON } from "./map-icons";
import styles from "./OperationalMap.module.css";

const CLUSTER_RADIUS_PX = 46;
/** A partir deste zoom um agrupamento abre a lista em vez de aproximar. */
const CLUSTER_LIST_ZOOM = 16;
/** Deslocamento do ponteiro acima do qual o clique é tratado como arraste do mapa. */
const DRAG_TOLERANCE_PX = 5;

export interface FocusRequest {
  key: string;
  seq: number;
}

interface OperationalMapCanvasProps {
  groups: LocationGroup[];
  selectedKey: string | null;
  /** Incrementado para enquadrar todos os pontos. */
  fitSeq: number;
  focusRequest: FocusRequest | null;
  onSelectLocation: (key: string) => void;
  onSelectCluster: (keys: string[]) => void;
  onMapError: (message: string) => void;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function describeGroup(group: LocationGroup) {
  const parts = [group.name];
  if (group.implementations.length) parts.push(plural(group.implementations.length, "implantação", "implantações"));
  if (group.activities.length) parts.push(plural(group.activities.length, "atividade", "atividades"));
  const late = group.overdueImplementations + group.overdueActivities;
  if (late) parts.push(plural(late, "registro atrasado", "registros atrasados"));
  if (group.blockedActivities) parts.push(plural(group.blockedActivities, "atividade bloqueada", "atividades bloqueadas"));
  return parts.join(", ");
}

function chip(className: string, icon: string, count: number | null) {
  const element = document.createElement("span");
  element.className = className;
  element.innerHTML = icon; // SVG estático do próprio código, sem dado do usuário.
  if (count !== null) {
    const value = document.createElement("span");
    value.textContent = String(count);
    element.append(value);
  }
  return element;
}

/** Marcador de um local: selo da unidade + contadores de implantações e atividades. */
function locationMarker(group: LocationGroup, selected: boolean) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = [styles.marker, selected ? styles.markerSelected : "", hasAlerts(group) ? styles.markerAlert : ""]
    .filter(Boolean)
    .join(" ");
  button.setAttribute("aria-label", describeGroup(group));
  button.setAttribute("aria-pressed", String(selected));
  button.title = group.name;

  const body = document.createElement("span");
  body.className = styles.markerBody;
  if (group.unit) body.append(chip(`${styles.chip} ${styles.chipUnit}`, UNIT_ICON, null));
  if (group.implementations.length) {
    body.append(
      chip(
        `${styles.chip} ${styles.chipImplementation} ${group.overdueImplementations ? styles.chipLate : ""}`,
        IMPLEMENTATION_ICON,
        group.implementations.length,
      ),
    );
  }
  if (group.activities.length) {
    body.append(
      chip(
        `${styles.chip} ${styles.chipActivity} ${group.overdueActivities || group.blockedActivities ? styles.chipLate : ""}`,
        ACTIVITY_ICON,
        group.activities.length,
      ),
    );
  }
  button.append(body);
  return button;
}

function clusterMarker(members: LocationGroup[]) {
  const button = document.createElement("button");
  button.type = "button";
  const alerts = members.filter(hasAlerts).length;
  button.className = [styles.cluster, alerts ? styles.clusterAlert : ""].filter(Boolean).join(" ");
  const records = members.reduce((sum, group) => sum + group.implementations.length + group.activities.length, 0);
  button.setAttribute(
    "aria-label",
    `${plural(members.length, "local agrupado", "locais agrupados")}${records ? `, ${plural(records, "registro", "registros")}` : ""}${alerts ? `, ${alerts} com alerta` : ""}. Aproximar.`,
  );
  const count = document.createElement("span");
  count.textContent = String(members.length);
  button.append(count);
  const size = Math.min(56, 36 + Math.round(Math.log2(members.length) * 6));
  button.style.width = `${size}px`;
  button.style.height = `${size}px`;
  return button;
}

interface PlacedElement {
  element: HTMLElement;
  lngLat: [number, number];
}

/**
 * Camada HTML própria sobre o MapLibre: marcadores acessíveis (botões) e
 * agrupamento por distância em pixels. Durante o movimento só reposiciona;
 * ao fim do movimento (ou quando os dados mudam) recalcula os agrupamentos.
 */
class MarkerLayer {
  private readonly container = document.createElement("div");
  private groups: LocationGroup[] = [];
  private selectedKey: string | null = null;
  private placed: PlacedElement[] = [];
  private frame = 0;
  private pointerStart: { x: number; y: number } | null = null;

  constructor(
    private readonly map: MapLibreMap,
    private readonly handlers: { onLocation: (key: string) => void; onCluster: (members: LocationGroup[]) => void },
  ) {
    this.container.className = styles.overlay;
    // Dentro do contêiner do canvas: arrastar e rolar sobre um marcador continua movendo o mapa.
    map.getCanvasContainer().appendChild(this.container);
    map.on("move", this.schedulePosition);
    map.on("moveend", this.rebuild);
    map.on("resize", this.rebuild);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.map.off("move", this.schedulePosition);
    this.map.off("moveend", this.rebuild);
    this.map.off("resize", this.rebuild);
    this.container.remove();
  }

  update(groups: LocationGroup[], selectedKey: string | null) {
    this.groups = groups;
    this.selectedKey = selectedKey;
    this.rebuild();
  }

  private readonly schedulePosition = () => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.position);
  };

  private readonly position = () => {
    for (const item of this.placed) {
      const point = this.map.project(item.lngLat);
      item.element.style.left = `${point.x}px`;
      item.element.style.top = `${point.y}px`;
    }
  };

  private readonly rebuild = () => {
    const points = this.groups.map((group) => {
      const point = this.map.project([group.longitude, group.latitude]);
      return { x: point.x, y: point.y, group };
    });
    this.placed = clusterPoints(points, CLUSTER_RADIUS_PX).map((cluster) => {
      const single = cluster.members.length === 1;
      const members = cluster.members.map((member) => member.group);
      const element = single
        ? locationMarker(members[0], members[0].key === this.selectedKey)
        : clusterMarker(members);
      const lngLat: [number, number] = single
        ? [members[0].longitude, members[0].latitude]
        : (() => {
            const center = this.map.unproject([cluster.x, cluster.y]);
            return [center.lng, center.lat] as [number, number];
          })();
      element.addEventListener("pointerdown", (event) => {
        this.pointerStart = { x: event.clientX, y: event.clientY };
      });
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        const start = this.pointerStart;
        this.pointerStart = null;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_TOLERANCE_PX) return;
        if (single) this.handlers.onLocation(members[0].key);
        else this.handlers.onCluster(members);
      });
      return { element, lngLat };
    });

    // Preserva o foco do teclado ao redesenhar (zoom/seleção).
    const focusedLabel =
      document.activeElement instanceof HTMLElement && this.container.contains(document.activeElement)
        ? document.activeElement.getAttribute("aria-label")
        : null;
    this.container.replaceChildren(...this.placed.map((item) => item.element));
    this.position();
    if (focusedLabel) {
      this.placed
        .find((item) => item.element.getAttribute("aria-label") === focusedLabel)
        ?.element.focus({ preventScroll: true });
    }
  };
}

function fitTo(map: MapLibreMap, groups: LocationGroup[]) {
  if (groups.length === 0) {
    map.easeTo({ center: BRAZIL_CENTER, zoom: BRAZIL_ZOOM });
    return;
  }
  if (groups.length === 1) {
    map.easeTo({ center: [groups[0].longitude, groups[0].latitude], zoom: 14 });
    return;
  }
  const bounds = new maplibregl.LngLatBounds();
  groups.forEach((group) => bounds.extend([group.longitude, group.latitude]));
  map.fitBounds(bounds, { padding: 64, maxZoom: 15 });
}

export default function OperationalMapCanvas({
  groups,
  selectedKey,
  fitSeq,
  focusRequest,
  onSelectLocation,
  onSelectCluster,
  onMapError,
}: OperationalMapCanvasProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const layerRef = useRef<MarkerLayer | null>(null);
  const groupsRef = useRef(groups);
  const handlersRef = useRef({ onSelectLocation, onSelectCluster, onMapError });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    groupsRef.current = groups;
    handlersRef.current = { onSelectLocation, onSelectCluster, onMapError };
  });

  // Inicialização única do mapa.
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const map = createMap({
      container: element,
      cooperativeGestures: true,
      onSourceError: (message) => handlersRef.current.onMapError(message),
    });
    mapRef.current = map;
    layerRef.current = new MarkerLayer(map, {
      onLocation: (key) => handlersRef.current.onSelectLocation(key),
      onCluster: (members) => {
        if (map.getZoom() >= CLUSTER_LIST_ZOOM) {
          handlersRef.current.onSelectCluster(members.map((member) => member.key));
          return;
        }
        fitTo(map, members);
      },
    });
    // Os marcadores não dependem do estilo: aparecem mesmo se a fonte de mapas falhar.
    setReady(true);

    return () => {
      layerRef.current?.destroy();
      layerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    layerRef.current?.update(groups, selectedKey);
  }, [groups, selectedKey, ready]);

  useEffect(() => {
    if (ready && mapRef.current) fitTo(mapRef.current, groupsRef.current);
  }, [fitSeq, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focusRequest) return;
    const group = groupsRef.current.find((item) => item.key === focusRequest.key);
    if (!group) return;
    map.easeTo({ center: [group.longitude, group.latitude], zoom: Math.max(map.getZoom(), 12) });
  }, [focusRequest, ready]);

  // O MapLibre aplica position: relative ao contêiner; o posicionamento absoluto fica no invólucro.
  return (
    <div className={styles.canvas}>
      <div ref={elementRef} className={styles.canvasMap} role="region" aria-label="Mapa operacional" />
    </div>
  );
}
