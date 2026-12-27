/**
 * Fonte do mapa base (MapLibre GL JS).
 *
 * Padrão: estilo "liberty" do OpenFreeMap (https://openfreemap.org): tiles
 * vetoriais com dados do OpenStreetMap, sem chave, sem cadastro e com uso
 * comercial permitido, oferecido "como está" (sem SLA). A atribuição
 * (OpenFreeMap, OpenMapTiles e OpenStreetMap) vem no próprio estilo e é
 * exibida pelo controle de atribuição do mapa: não remover.
 *
 * Para trocar de provedor (MapTiler, Stadia, servidor próprio etc.), defina
 * NEXT_PUBLIC_MAP_STYLE_URL com a URL de um estilo MapLibre/Mapbox GL v8.
 * Nenhum outro código precisa mudar.
 */
export const DEFAULT_MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

export function getMapStyleUrl() {
  const configured = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
  return configured || DEFAULT_MAP_STYLE_URL;
}

/** Centro geográfico aproximado do Brasil (vista inicial sem pontos). */
export const BRAZIL_CENTER: [number, number] = [-51.9253, -14.235];
export const BRAZIL_ZOOM = 3.4;

export const MAP_SOURCE_ERROR = "Não foi possível carregar o mapa base (fonte de mapas indisponível ou sem conexão).";
