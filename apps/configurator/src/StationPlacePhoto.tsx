import { useEffect, useRef, useState } from "react";
import { loadStationPhoto, type StationPhoto } from "./googlePlaces";
import type { StationPoint } from "./data/stations";

type StationPlacePhotoProps = {
  station: StationPoint;
  onPhotoReady?: () => void;
};

let hasReportedGooglePlacesError = false;

export function StationPlacePhoto({ station, onPhotoReady }: StationPlacePhotoProps) {
  const [photo, setPhoto] = useState<StationPhoto | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const onPhotoReadyRef = useRef(onPhotoReady);
  onPhotoReadyRef.current = onPhotoReady;

  useEffect(() => {
    let active = true;
    setPhoto(null);
    setImageLoaded(false);

    loadStationPhoto(station.id, station.label ?? station.id, station.coordinates)
      .then(result => {
        if (!active) return;
        setPhoto(result);
        if (!result) onPhotoReadyRef.current?.();
      })
      .catch(error => {
        if (!active) return;
        if (!hasReportedGooglePlacesError) {
          const message = error instanceof Error ? error.message : String(error);
          console.error(`Google Places photo request failed for ${station.label}: ${message}`, error);
          hasReportedGooglePlacesError = true;
        }
        onPhotoReadyRef.current?.();
      });

    return () => {
      active = false;
    };
  }, [station]);

  return (
    <div className="station-card__media">
      {photo && (
        <img
          className={`station-card__image${imageLoaded ? " station-card__image--loaded" : ""}`}
          src={photo.imageUrl}
          alt={`Photo of ${station.label}`}
          loading="lazy"
          decoding="async"
          onLoad={() => {
            setImageLoaded(true);
            onPhotoReadyRef.current?.();
          }}
          onError={() => onPhotoReadyRef.current?.()}
        />
      )}
      {photo?.attributions.map((attribution, index) => (
        <span className="station-card__credit" key={`${attribution.displayName}-${index}`}>
          {attribution.uri ? (
            <a href={attribution.uri} target="_blank" rel="noopener noreferrer">
              {attribution.displayName}
            </a>
          ) : attribution.displayName}
        </span>
      ))}
    </div>
  );
}
