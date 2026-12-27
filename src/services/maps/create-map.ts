import maplibregl, { type Map as MapLibreMap, type MapOptions } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import { BRAZIL_CENTER, BRAZIL_ZOOM, MAP_SOURCE_ERROR, getMapStyleUrl } from "./map-style";

/** Textos dos controles do MapLibre em português. */
export const MAP_LOCALE_PT_BR: Record<string, string> = {
  "AttributionControl.ToggleAttribution": "Mostrar/ocultar créditos do mapa",
  "AttributionControl.MapFeedback": "Enviar correção do mapa",
  "FullscreenControl.Enter": "Tela cheia",
  "FullscreenControl.Exit": "Sair da tela cheia",
  "GeolocateControl.FindMyLocation": "Minha localização",
  "GeolocateControl.LocationNotAvailable": "Localização indisponível",
  "LogoControl.Title": "Logo do MapLibre",
  "Map.Title": "Mapa",
  "Marker.Title": "Marcador do mapa",
  "NavigationControl.ResetBearing": "Arraste para girar o mapa; clique para voltar ao norte",
  "NavigationControl.ZoomIn": "Aproximar",
  "NavigationControl.ZoomOut": "Afastar",
  "Popup.Close": "Fechar",
  "ScaleControl.Meters": "m",
  "ScaleControl.Kilometers": "km",
  "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl + rolagem para aproximar o mapa",
  "CooperativeGesturesHandler.MacHelpText": "Use ⌘ + rolagem para aproximar o mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
};

interface CreateMapOptions extends Partial<Omit<MapOptions, "container" | "style">> {
  container: HTMLElement;
  /** Chamado uma única vez quando o estilo ou os tiles do mapa base não carregam. */
  onSourceError?: (message: string) => void;
}

/**
 * Cria um mapa MapLibre com a fonte configurada (map-style.ts), controles em
 * português, zoom/rotação por toque e tratamento único de falha da fonte.
 * Os marcadores e dados da MEGA ficam por conta de quem chama.
 */
export function createMap({ container, onSourceError, ...options }: CreateMapOptions): MapLibreMap {
  const map = new maplibregl.Map({
    container,
    style: getMapStyleUrl(),
    center: BRAZIL_CENTER,
    zoom: BRAZIL_ZOOM,
    locale: MAP_LOCALE_PT_BR,
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
    maxPitch: 0,
    ...options,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");

  let reported = false;
  map.on("error", (event) => {
    // Erros de estilo/tiles (rede, 4xx/5xx, CORS). Mostra um aviso só.
    if (reported) return;
    reported = true;
    console.warn("[mapa] falha na fonte de mapas:", event.error?.message ?? event);
    onSourceError?.(MAP_SOURCE_ERROR);
  });

  return map;
}

export type { MapLibreMap };
export { maplibregl };
