import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { mountMap } from "./mapLifecycle";
import type { ItalyMapHandle, ItalyMapProps, Territory } from "./types";

/** Renders the map container and reports initialization errors through an accessible alert. */
const ItalyMap = forwardRef<ItalyMapHandle, ItalyMapProps>(function ItalyMap(props, ref) {
  const container = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof mountMap> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    selectTerritory: (territory: Territory | null) => controller.current?.selectTerritory(territory),
  }), []);

  /** Mounts the MapLibre controller once per component mount. */
  useEffect(() => {
    if (!container.current) return;
    const map = mountMap(container.current, setError);
    controller.current = map;

    /** Disconnects the controller and releases its resources on unmount. */
    return () => {
      controller.current = null;
      map.dispose();
    };
  }, []);

  /** Passes the latest committed props to the existing controller. */
  useEffect(() => {
    controller.current?.update(props);
  });

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={container} style={{ width: "100%", height: "100%" }} />
      {error && (
        <div role="alert" style={{ position: "absolute", top: 16, left: 16, background: "#101318", color: "white", padding: 12 }}>
          {error}
        </div>
      )}
    </div>
  );
});

export default ItalyMap;
