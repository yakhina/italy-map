import { AnimatedStationCards } from "./AnimatedStationCards";
import { stations } from "./data/stations";
import "./StationExample.css";


type StationPanelProps = {
  visiblePointIds: string[];
  selectedPointId: string | null;
  label: string;
};

export function StationPanel({ visiblePointIds, selectedPointId, label }: StationPanelProps) {
  const visible = new Set(visiblePointIds);
  const items = stations.filter(station => selectedPointId
    ? station.id === selectedPointId
    : visible.has(station.id));

  return (
    <aside
      className={`station-panel${items.length ? " station-panel--open" : ""}`}
      aria-label={label}
      aria-hidden={!items.length}
      inert={!items.length}
    >
      <AnimatedStationCards stations={items} selectedStationId={selectedPointId} />
    </aside>
  );
}
