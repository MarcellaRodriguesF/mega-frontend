"use client";

import { useEffect, useRef, useState } from "react";

import { getGoogleMapsMapId, loadGoogleMaps } from "@/services/google-maps/google-maps-loader";
import { clusterPoints, hasAlerts, type LocationGroup } from "./map-model";
import { ACTIVITY_ICON, IMPLEMENTATION_ICON, UNIT_ICON } from "./map-icons";
import styles from "./OperationalMap.module.css";

const BRAZIL_CENTER = { lat: -14.235, lng: -51.9253 };
const CLUSTER_RADIUS_PX = 46;
/** A partir deste zoom um agrupamento abre a lista em vez de aproximar. */
const CLUSTER_LIST_ZOOM = 16;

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

interface MarkerOverlay extends google.maps.OverlayView {
  update(groups: LocationGroup[], selectedKey: string | null): void;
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

/**
 * Camada HTML própria (OverlayView): funciona com ou sem Map ID, permite
 * marcadores acessíveis (botões) e agrupamento recalculado a cada zoom.
 */
function createMarkerOverlay(
  map: google.maps.Map,
  handlers: { onLocation: (key: string) => void; onCluster: (members: LocationGroup[]) => void },
): MarkerOverlay {
  class Overlay extends google.maps.OverlayView implements MarkerOverlay {
    private readonly container = document.createElement("div");
    private groups: LocationGroup[] = [];
    private selectedKey: string | null = null;

    onAdd() {
      this.container.className = styles.overlay;
      google.maps.OverlayView.preventMapHitsAndGesturesFrom(this.container);
      this.getPanes()?.overlayMouseTarget.appendChild(this.container);
    }

    onRemove() {
      this.container.remove();
    }

    update(groups: LocationGroup[], selectedKey: string | null) {
      this.groups = groups;
      this.selectedKey = selectedKey;
      this.draw();
    }

    draw() {
      const projection = this.getProjection();
      if (!projection) return;
      const points = this.groups.flatMap((group) => {
        const pixel = projection.fromLatLngToDivPixel(new google.maps.LatLng(group.latitude, group.longitude));
        return pixel ? [{ x: pixel.x, y: pixel.y, group }] : [];
      });
      const elements = clusterPoints(points, CLUSTER_RADIUS_PX).map((cluster) => {
        const single = cluster.members.length === 1;
        const element = single
          ? locationMarker(cluster.members[0].group, cluster.members[0].group.key === this.selectedKey)
          : clusterMarker(cluster.members.map((member) => member.group));
        element.style.left = `${single ? cluster.members[0].x : cluster.x}px`;
        element.style.top = `${single ? cluster.members[0].y : cluster.y}px`;
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          if (single) handlers.onLocation(cluster.members[0].group.key);
          else handlers.onCluster(cluster.members.map((member) => member.group));
        });
        return element;
      });
      // Preserva o foco do teclado ao redesenhar (zoom/seleção).
      const focusedLabel =
        document.activeElement instanceof HTMLElement && this.container.contains(document.activeElement)
          ? document.activeElement.getAttribute("aria-label")
          : null;
      this.container.replaceChildren(...elements);
      if (focusedLabel) {
        elements.find((element) => element.getAttribute("aria-label") === focusedLabel)?.focus({ preventScroll: true });
      }
    }
  }
  const overlay = new Overlay();
  overlay.setMap(map);
  return overlay;
}

let lastGoogleMapsError: string | null = null;

/** Causas documentadas em developers.google.com/maps/documentation/javascript/error-messages. */
const GOOGLE_MAPS_ERRORS: Record<string, string> = {
  BillingNotEnabledMapError:
    "O faturamento não está habilitado no projeto do Google Cloud desta chave (BillingNotEnabledMapError). O mapa fica em modo restrito até que o faturamento seja ativado.",
  ApiNotActivatedMapError: "A Maps JavaScript API não está ativada no projeto do Google Cloud desta chave (ApiNotActivatedMapError).",
  RefererNotAllowedMapError: "Este endereço não está autorizado nas restrições da chave do Google Maps (RefererNotAllowedMapError).",
  InvalidKeyMapError: "A chave do Google Maps é inválida (InvalidKeyMapError).",
  ExpiredKeyMapError: "A chave do Google Maps expirou (ExpiredKeyMapError).",
  MissingKeyMapError: "A chave do Google Maps não foi informada (MissingKeyMapError).",
};

export function describeGoogleMapsError(message: unknown): string | null {
  if (typeof message !== "string") return null;
  const match = message.match(/Google Maps JavaScript API error: (\w+)/);
  if (!match) return null;
  return GOOGLE_MAPS_ERRORS[match[1]] ?? `O Google Maps recusou o carregamento (${match[1]}).`;
}

function fitTo(map: google.maps.Map, groups: LocationGroup[]) {
  if (groups.length === 0) {
    map.setCenter(BRAZIL_CENTER);
    map.setZoom(4);
    return;
  }
  if (groups.length === 1) {
    map.setCenter({ lat: groups[0].latitude, lng: groups[0].longitude });
    map.setZoom(14);
    return;
  }
  const bounds = new google.maps.LatLngBounds();
  groups.forEach((group) => bounds.extend({ lat: group.latitude, lng: group.longitude }));
  map.fitBounds(bounds, 64);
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
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlayRef = useRef<MarkerOverlay | null>(null);
  const groupsRef = useRef(groups);
  const handlersRef = useRef({ onSelectLocation, onSelectCluster, onMapError });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    groupsRef.current = groups;
    handlersRef.current = { onSelectLocation, onSelectCluster, onMapError };
  });

  // Inicialização única do mapa.
  useEffect(() => {
    let cancelled = false;
    const element = elementRef.current;

    // Erros de conta do Google (ex.: BillingNotEnabledMapError) não geram
    // evento: a API só os publica no console, com o código documentado.
    // Repassamos ao console original e mostramos a causa na tela.
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      originalConsoleError(...args);
      const description = describeGoogleMapsError(args[0]);
      if (description) {
        lastGoogleMapsError = description;
        handlersRef.current.onMapError(description);
      }
    };
    // A API registra o erro uma vez por página; ao reabrir a aba, reexibe.
    if (lastGoogleMapsError) handlersRef.current.onMapError(lastGoogleMapsError);

    // Falhas de autenticação/configuração da chave (inclui restrição de referrer).
    const previousAuthFailure = (window as { gm_authFailure?: () => void }).gm_authFailure;
    (window as { gm_authFailure?: () => void }).gm_authFailure = () => {
      handlersRef.current.onMapError("A chave do Google Maps foi recusada (autenticação ou restrição de domínio).");
    };

    loadGoogleMaps()
      .then(({ maps }) => {
        if (cancelled || !element) return;
        const map = new maps.Map(element, {
          center: BRAZIL_CENTER,
          zoom: 4,
          mapId: getGoogleMapsMapId() || undefined,
          clickableIcons: false,
          gestureHandling: "cooperative",
          streetViewControl: false,
          mapTypeControl: true,
          mapTypeControlOptions: {
            style: google.maps.MapTypeControlStyle.DROPDOWN_MENU,
            position: google.maps.ControlPosition.TOP_LEFT,
          },
          // Tela cheia própria (do quadro inteiro): a do Google levaria só o
          // canvas e esconderia painel, legenda e controles.
          fullscreenControl: false,
          zoomControl: true,
          zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
        });
        mapRef.current = map;
        overlayRef.current = createMarkerOverlay(map, {
          onLocation: (key) => handlersRef.current.onSelectLocation(key),
          onCluster: (members) => {
            const zoom = map.getZoom() ?? 0;
            if (zoom >= CLUSTER_LIST_ZOOM) {
              handlersRef.current.onSelectCluster(members.map((member) => member.key));
              return;
            }
            fitTo(map, members);
          },
        });
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          handlersRef.current.onMapError(error instanceof Error ? error.message : "Não foi possível carregar o Google Maps.");
        }
      });

    return () => {
      cancelled = true;
      console.error = originalConsoleError;
      overlayRef.current?.setMap(null);
      overlayRef.current = null;
      mapRef.current = null;
      (window as { gm_authFailure?: () => void }).gm_authFailure = previousAuthFailure;
    };
  }, []);

  useEffect(() => {
    overlayRef.current?.update(groups, selectedKey);
  }, [groups, selectedKey, ready]);

  useEffect(() => {
    if (ready && mapRef.current) fitTo(mapRef.current, groupsRef.current);
  }, [fitSeq, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focusRequest) return;
    const group = groupsRef.current.find((item) => item.key === focusRequest.key);
    if (!group) return;
    map.panTo({ lat: group.latitude, lng: group.longitude });
    if ((map.getZoom() ?? 0) < 12) map.setZoom(12);
  }, [focusRequest, ready]);

  return <div ref={elementRef} className={styles.canvas} role="region" aria-label="Mapa operacional" />;
}
