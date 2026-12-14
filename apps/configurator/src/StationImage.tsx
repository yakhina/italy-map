import { useEffect, useRef, useState } from "react";
import type { StationPoint } from "./data/stations";

type StationImageProps = {
  station: StationPoint;
  onImageReady?: () => void;
};

export function StationImage({ station, onImageReady }: StationImageProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const onImageReadyRef = useRef(onImageReady);
  onImageReadyRef.current = onImageReady;

  useEffect(() => {
    if (!station.imageUrl) onImageReadyRef.current?.();
  }, [station.imageUrl]);

  return (
    <div className="station-card__media">
      {station.imageUrl && !imageFailed && (
        <img
          className={`station-card__image${imageLoaded ? " station-card__image--loaded" : ""}`}
          src={station.imageUrl}
          alt={`Photo of ${station.label}`}
          loading="lazy"
          decoding="async"
          onLoad={() => {
            setImageLoaded(true);
            onImageReadyRef.current?.();
          }}
          onError={() => {
            setImageFailed(true);
            onImageReadyRef.current?.();
          }}
        />
      )}
    </div>
  );
}
