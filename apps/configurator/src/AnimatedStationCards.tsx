import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { StationImage } from "./StationImage";
import { StationAttribution } from "./StationAttribution";
import type { StationPoint } from "./data/stations";

type RowPhase = "idle" | "leaving" | "waiting" | "entering";

const ROW_FADE_OUT_DURATION = 140;
const ROW_FADE_IN_DURATION = 220;
const SELECTED_IMAGE_TIMEOUT = 1200;

type AnimatedStationCardsProps = {
  stations: StationPoint[];
  selectedStationId: string | null;
};

export function AnimatedStationCards({ stations, selectedStationId }: AnimatedStationCardsProps) {
  const [displayedStations, setDisplayedStations] = useState(stations);
  const [phase, setPhase] = useState<RowPhase>("idle");
  const phaseRef = useRef(phase);
  const displayedStationsRef = useRef(stations);
  const latestStationsRef = useRef(stations);
  const selectedStationIdRef = useRef(selectedStationId);
  const transitionTimer = useRef<number | null>(null);
  const stationIds = stations.map(station => station.id).join("\u0000");
  const lastStationIds = useRef(stationIds);

  latestStationsRef.current = stations;
  selectedStationIdRef.current = selectedStationId;
  phaseRef.current = phase;

  function startEntering() {
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
    phaseRef.current = "entering";
    setPhase("entering");
    transitionTimer.current = window.setTimeout(() => {
      phaseRef.current = "idle";
      setPhase("idle");
      transitionTimer.current = null;
    }, ROW_FADE_IN_DURATION);
  }

  function onImageReady(stationId: string) {
    if (phaseRef.current !== "waiting" || selectedStationIdRef.current !== stationId) return;
    startEntering();
  }

  useLayoutEffect(() => {
    if (lastStationIds.current === stationIds) return;
    lastStationIds.current = stationIds;

    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);

    const showLatestStations = () => {
      const nextStations = latestStationsRef.current;
      displayedStationsRef.current = nextStations;
      setDisplayedStations(nextStations);
      const selectedId = selectedStationIdRef.current;
      const waitForSelectedImage = Boolean(
        selectedId && nextStations.some(station => station.id === selectedId),
      );

      if (waitForSelectedImage) {
        phaseRef.current = "waiting";
        setPhase("waiting");
        transitionTimer.current = window.setTimeout(startEntering, SELECTED_IMAGE_TIMEOUT);
      } else if (nextStations.length) {
        startEntering();
      } else {
        phaseRef.current = "idle";
        setPhase("idle");
        transitionTimer.current = null;
      }
    };

    if (!displayedStationsRef.current.length) {
      showLatestStations();
      return;
    }

    phaseRef.current = "leaving";
    setPhase("leaving");
    transitionTimer.current = window.setTimeout(showLatestStations, ROW_FADE_OUT_DURATION);
  }, [stationIds]);

  useEffect(() => () => {
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current);
  }, []);

  const isUnavailable = phase === "leaving" || phase === "waiting";

  return (
    <div
      className={`station-panel__content station-panel__content--${phase}`}
      inert={isUnavailable}
    >
      {displayedStations.map(station => (
        <article className="station-card" data-station-id={station.id} key={station.id}>
          <StationImage station={station} onImageReady={() => onImageReady(station.id)} />
          <StationAttribution attribution={station.attribution} stationLabel={station.label} />
          <span className="station-card__overlay">
            <a
              className="station-card__map-link"
              href={station.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={isUnavailable ? -1 : undefined}
            >
              <span className="station-card__title">{station.label}</span>
              <span className="station-card__map-label">Google Maps ↗</span>
            </a>
          </span>
        </article>
      ))}
    </div>
  );
}
