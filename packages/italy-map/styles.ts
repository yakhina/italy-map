import type { StyleSpecification } from "maplibre-gl";
import { celesteStyles } from "./themes/celeste";
import type { ItalyMapBasemap, ItalyMapStyles, TerritoryLabelStyle, TerritoryStyle, TerritoryStyleWithLabels } from "./types";

type ResolvedTerritoryStyle = Required<TerritoryStyle>;
type ResolvedTerritoryLabelStyle = Required<Pick<TerritoryLabelStyle, "textColor" | "hoverTextColor" | "textSize" | "show" | "font">>
  & Pick<TerritoryLabelStyle, "textSizeByZoom">;
type ResolvedTerritoryStyleWithLabels = Required<TerritoryStyleWithLabels>
  & { territoryLabels: ResolvedTerritoryLabelStyle };
type ResolvedStyles = {
  basemap: ItalyMapBasemap;
  language: "en" | "it";
  protomapsApiKey?: string;
  attributionCompact: boolean;
  maplibreLogo: boolean;
  showTerritoryNames: boolean;
  background: Required<NonNullable<ItalyMapStyles["background"]>>;
  country: Pick<ResolvedTerritoryStyleWithLabels, keyof NonNullable<ItalyMapStyles["country"]>>;
  regions: ResolvedTerritoryStyleWithLabels;
  provinces: ResolvedTerritoryStyleWithLabels;
  comuni: ResolvedTerritoryStyleWithLabels;
  rendering: Required<NonNullable<ItalyMapStyles["rendering"]>>;
  points: Required<NonNullable<ItalyMapStyles["points"]>>;
};

/** Merges caller overrides with the default Celeste theme. */
export function resolveStyles(styles: ItalyMapStyles = {}): ResolvedStyles {
  return {
    basemap: styles.basemap ?? "none",
    language: styles.language ?? "it",
    protomapsApiKey: styles.protomapsApiKey,
    attributionCompact: styles.attributionCompact ?? false,
    maplibreLogo: styles.maplibreLogo ?? false,
    showTerritoryNames: styles.showTerritoryNames ?? true,
    background: { ...celesteStyles.background, ...styles.background },
    country: {
      ...celesteStyles.country,
      fill: styles.country?.fill ?? celesteStyles.country.fill,
      fillOpacity: styles.country?.fillOpacity ?? celesteStyles.country.fillOpacity,
      selectedFill: styles.country?.selectedFill ?? celesteStyles.country.selectedFill,
      territoryLabels: { ...celesteStyles.country.territoryLabels, ...styles.country?.territoryLabels },
    },
    regions: {
      ...celesteStyles.regions,
      ...styles.regions,
      territoryLabels: { ...celesteStyles.regions.territoryLabels, ...styles.regions?.territoryLabels },
    },
    provinces: {
      ...celesteStyles.provinces,
      ...styles.provinces,
      territoryLabels: { ...celesteStyles.provinces.territoryLabels, ...styles.provinces?.territoryLabels },
    },
    comuni: {
      ...celesteStyles.comuni,
      ...styles.comuni,
      territoryLabels: { ...celesteStyles.comuni.territoryLabels, ...styles.comuni?.territoryLabels },
    },
    rendering: { ...celesteStyles.rendering, ...styles.rendering },
    points: { ...celesteStyles.points, ...styles.points },
  } as ResolvedStyles;
}

/** Creates the background-only style used by the territory map. */
export function territoryMapStyle(styles: ItalyMapStyles = {}): StyleSpecification {
  const background = resolveStyles(styles).background;
  return {
    version: 8,
    glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
    sources: {},
    layers: [{
      id: "map-background",
      type: "background",
      paint: {
        "background-color": background.color,
        "background-opacity": background.opacity,
      },
    }],
  };
}

/** Backwards-compatible export for consumers of the previous default style object. */
export const defaultTerritoryStyles = celesteStyles;
