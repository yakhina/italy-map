const apiKey = import.meta.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

type LatLng = { lat: () => number; lng: () => number };
type PhotoAttribution = { displayName: string; uri?: string };
type PlacePhoto = {
  getURI: (options?: { maxWidth?: number; maxHeight?: number }) => string;
  authorAttributions?: PhotoAttribution[];
};
type PlaceSearchResult = {
  id?: string;
  location?: LatLng;
};
type PlaceDetails = {
  photos?: PlacePhoto[];
  fetchFields: (request: { fields: string[] }) => Promise<void>;
};
export type StationPhoto = {
  imageUrl: string;
  attributions: PhotoAttribution[];
};
type PlacesLibrary = {
  Place: {
    new (options: { id: string }): PlaceDetails;
    searchByText: (request: {
      textQuery: string;
      fields: string[];
      locationBias: { center: { lat: number; lng: number }; radius: number };
    }) => Promise<{ places?: PlaceSearchResult[] }>;
  };
};

function distanceMeters(first: [number, number], second: [number, number]): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const [firstLng, firstLat] = first.map(radians);
  const [secondLng, secondLat] = second.map(radians);
  const latitudeDelta = secondLat - firstLat;
  const longitudeDelta = secondLng - firstLng;
  const value = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLat) * Math.cos(secondLat) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

let placesLibraryPromise: Promise<PlacesLibrary> | undefined;
const stationPhotoCache = new Map<string, Promise<StationPhoto | null>>();

function loadPlacesLibrary(): Promise<PlacesLibrary> {
  if (!placesLibraryPromise) {
    if (!apiKey) {
      return Promise.reject(new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured."));
    }

    const maps = (window.google ??= {}).maps ??= {};
    if (!maps.importLibrary) {
      const requestedLibraries = new Set<string>();
      let scriptPromise: Promise<void> | undefined;
      const importLibrary = (libraryName: string): Promise<unknown> => {
        requestedLibraries.add(libraryName);
        if (!scriptPromise) {
          scriptPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            const parameters = new URLSearchParams({
              key: apiKey,
              v: "weekly",
              callback: "google.maps.__ib__",
            });
            parameters.set("libraries", [...requestedLibraries].join(","));
            maps.__ib__ = resolve;
            script.async = true;
            script.src = `https://maps.googleapis.com/maps/api/js?${parameters}`;
            script.onerror = () => reject(new Error("Google Maps JavaScript API failed to load."));
            script.nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
            document.head.append(script);
          });
        }

        return scriptPromise.then(() => {
          const loadedImportLibrary = maps.importLibrary;
          if (!loadedImportLibrary || loadedImportLibrary === importLibrary) {
            throw new Error("Google Maps JavaScript API did not initialize importLibrary.");
          }
          return loadedImportLibrary(libraryName);
        });
      };

      maps.importLibrary = importLibrary;
    }

    placesLibraryPromise = (maps.importLibrary("places") as Promise<PlacesLibrary>).catch(error => {
      placesLibraryPromise = undefined;
      throw error;
    });
  }
  return placesLibraryPromise;
}

export function loadStationPhoto(
  stationId: string,
  label: string,
  coordinates: [number, number],
): Promise<StationPhoto | null> {
  const cached = stationPhotoCache.get(stationId);
  if (cached) return cached;

  const request = loadPlacesLibrary().then(async ({ Place }) => {
    const [lng, lat] = coordinates;
    const { places = [] } = await Place.searchByText({
      textQuery: `${label} railway station, Italy`,
      fields: ["id", "location"],
      locationBias: { center: { lat, lng }, radius: 1000 },
    });
    const nearestPlace = places
      .filter((place): place is PlaceSearchResult & { id: string; location: LatLng } => Boolean(place.id && place.location))
      .map(place => ({
        ...place,
        distance: distanceMeters(coordinates, [place.location.lng(), place.location.lat()]),
      }))
      .sort((first, second) => first.distance - second.distance)[0];

    if (!nearestPlace || nearestPlace.distance > 1000) return null;

    const place = new Place({ id: nearestPlace.id });
    await place.fetchFields({ fields: ["photos"] });

    const photo = place.photos?.[0];
    if (!photo) return null;

    return {
      imageUrl: photo.getURI({ maxWidth: 1200, maxHeight: 1200 }),
      attributions: photo.authorAttributions ?? [],
    };
  });

  stationPhotoCache.set(stationId, request);
  void request.catch(() => {
    if (stationPhotoCache.get(stationId) === request) stationPhotoCache.delete(stationId);
  });
  return request;
}

declare global {
  interface Window {
    google?: {
      maps?: {
        importLibrary?: (libraryName: string) => Promise<unknown>;
        __ib__?: () => void;
      };
    };
  }
}
