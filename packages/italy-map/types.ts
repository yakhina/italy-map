import type { ExpressionSpecification, PaddingOptions } from "maplibre-gl";
export interface MapPoint {
  id: string;
  coordinates: [number, number];
  label?: string;
  description?: string;
}
export type TerritoryLevel = "regions" | "provinces" | "comuni";

export interface Territory {
  level: TerritoryLevel;
  id: string;
  label?: string;
  /** ISTAT code for regions, provinces, and comuni. */
  code?: string;
}

export interface TerritoryStyle {
  /** Fill color for the territory layer. */
  fill?: string;
  /** Fill opacity from 0 (transparent) to 1 (opaque). */
  fillOpacity?: number;
  /** Fill color while the territory is selected or hovered. */
  selectedFill?: string;
  /** Border color for the territory layer. */
  border?: string;
  /** Border width in pixels. */
  borderWidth?: number;
  /** Border rendering pattern. */
  borderStyle?: "solid" | "dashed";
  /** Dash and gap lengths used when borderStyle is dashed. */
  borderDashArray?: number[];
  /** Border opacity from 0 (transparent) to 1 (opaque). */
  borderOpacity?: number;
}

export interface TerritoryLabelStyle {
  textColor?: string;
  hoverTextColor?: string;
  textSize?: number;
  textSizeByZoom?: ExpressionSpecification;
  show?: boolean;
  font?: string;
}

export interface TerritoryStyleWithLabels extends TerritoryStyle {
  territoryLabels?: TerritoryLabelStyle;
}

/** Optional theme colors for the surrounding application UI. */
export interface ItalyMapUIColors {
  surface?: string;
  accent?: string;
  text?: string;
  hoverText?: string;
  panel?: string;
  selection?: string;
  background?: string;
  border?: string;
  panelText?: string;
}

export interface ItalyMapStyles {
  stylesKey?: string;
  stylesName?: string;
  /** Protomaps basemap flavor. Defaults to "none". */
  basemap?: ItalyMapBasemap;
  /** Language used for labels in the Protomaps basemap. Defaults to "it". */
  language?: "en" | "it";
  /** Browser-visible API key for the Protomaps hosted API; required when basemap is enabled and should use allowed-origin restrictions. */
  protomapsApiKey?: string;
  /** Controls whether the attribution control uses its compact presentation. Defaults to the current expanded presentation. */
  attributionCompact?: boolean;
  /** Shows the MapLibre logo. Defaults to false. */
  maplibreLogo?: boolean;
  /** Shows territory names for the active territory level. Defaults to true. */
  showTerritoryNames?: boolean;
  background?: { color?: string; opacity?: number };
  uiColors?: ItalyMapUIColors;
  regions?: TerritoryStyleWithLabels;
  provinces?: TerritoryStyleWithLabels;
  comuni?: TerritoryStyleWithLabels;
  /** Rendering defaults used by the map layers. */
  rendering?: {
    /** Opacity for the visually hidden point hit layer. */
    hiddenFillOpacity?: number;
    /** Minimum value used to clamp configurable widths and radii. */
    minStyleValue?: number;
  };
  /** Visual style for point circles; strokeColor may include alpha, e.g. rgba(..., 0.5). */
  points?: {
    color?: string;
    radius?: number;
    selectedColor?: string;
    strokeColor?: string;
    strokeWidth?: number;
    hitRadius?: number;
  };
}

export type ItalyMapBasemap = "none" | "light" | "dark" | "white" | "grayscale" | "black";

type TerritorySelectionZoom = number | "default" | "fitBounds";

export interface ItalyMapProps {
  styles?: ItalyMapStyles;
  /** Enables internal click selection. False disables it; omission preserves the legacy controlled selection API. */
  regionSelection?: boolean;
  /** Legacy controlled selections used only when regionSelection is omitted. */
  selectedTerritories?: readonly Territory[];
  /** Receives the next selection and the territory toggled by a map click, including available metadata. */
  onTerritoriesChange?: (selection: Territory[], toggled: Territory) => void;
  /** Reports the available territories when a collection finishes loading. */
  onTerritoriesLoad?: (level: TerritoryLevel, territories: Territory[]) => void;
  /** Legacy controlled region selection used only when regionSelection is omitted. */
  selectedRegionId?: string | null;
  /** Called with the GeoJSON ID of the clicked region, or null when the selection is cleared. */
  onRegionSelect?: (regionId: string | null) => void;
  points?: MapPoint[];
  selectedPointId?: string | null;
  /** Called with the ID of the point clicked on the map. */
  onPointSelect?: (pointId: string) => void;
  /** Reports IDs of valid points whose coordinates are inside the current map viewport. */
  onVisiblePointsChange?: (pointIds: string[]) => void;
  /** Sets the region zoom, uses the library default, or fits the region bounds. */
  regionSelectionZoom?: TerritorySelectionZoom;
  /** Sets the province zoom, uses the library default, or fits the province bounds. */
  provinceSelectionZoom?: TerritorySelectionZoom;
  /** Sets the commune zoom, uses the library default, or fits the selected commune bounds. */
  communeViewZoom?: TerritorySelectionZoom;
  /** Overrides the minimum camera zoom when a point is selected, including the basemap default. */
  pointSelectionMinZoom?: number;
  /** Padding used when fitting the map overview or selected territory bounds. */
  boundsPadding?: number | PaddingOptions;
  autoNavigate?: boolean;
  interactive?: boolean;
}

export interface ItalyMapHandle {
  /** Selects a region, province, or comune; child territories require their parent selection. Pass null to clear. */
  selectTerritory(territory: Territory | null): void;
}
