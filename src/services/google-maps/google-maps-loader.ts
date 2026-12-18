let librariesPromise: Promise<{
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
}> | null = null;

export function loadGoogleMaps() {
  if (librariesPromise) return librariesPromise;

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return Promise.reject(
      new Error("Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY para carregar o mapa."),
    );
  }

  librariesPromise = (async () => {
    const { importLibrary, setOptions } = await import("@googlemaps/js-api-loader");
    const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;

    setOptions({ key: apiKey, ...(mapId ? { mapIds: [mapId] } : {}) });

    const [maps, marker] = await Promise.all([
      importLibrary("maps"),
      importLibrary("marker"),
    ]);

    return { maps, marker };
  })().catch((error: unknown) => {
    librariesPromise = null;
    throw error;
  });

  return librariesPromise;
}

export function getGoogleMapsMapId() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
}
