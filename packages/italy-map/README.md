# italy-map

An interactive React map of Italy with region, province, and comune boundaries, built-in territory selection, points, themes, and optional MapLibre basemaps.

## Installation

```bash
npm install italy-map maplibre-gl
```

React 19 or later and React DOM 19 or later are required as peer dependencies.

Import the package styles once in your application:

```ts
import "italy-map/style.css";
import "italy-map/themes.css";
```

## Quick start

The map fills its parent, so the parent must have an explicit height.

```tsx
import { ItalyMap, notturnoStyles } from "italy-map";

export function MapExample() {
  return (
    <div style={{ width: "100%", height: "100vh" }}>
      <ItalyMap
        styles={notturnoStyles}
        regionSelection
        onRegionSelect={regionId => console.log("Region:", regionId)}
        onTerritoriesChange={(selection, changedTerritory) => {
          console.log("Selection:", selection, "Changed:", changedTerritory);
        }}
      />
    </div>
  );
}
```

## Territory selection

Set `regionSelection` to enable selection managed inside the map. The map handles territory clicks and camera navigation, then reports changes through callbacks.

```tsx
<ItalyMap
  regionSelection
  onRegionSelect={regionId => setRegionId(regionId)}
  onTerritoriesChange={(selection, changedTerritory) => {
    setTerritories(selection);
  }}
  onTerritoriesLoad={(level, territories) => {
    console.log("Loaded:", level, territories);
  }}
/>
```

Selection follows the hierarchy: select a region before its provinces, and a province before its comuni. `onRegionSelect` receives the region ID or `null` when the region selection is cleared. `onTerritoriesChange` receives the next province/comune selection and the territory toggled by the click.

When `regionSelection` is omitted, the legacy controlled API is used with `selectedRegionId` and `selectedTerritories`. Set `regionSelection={false}` to disable territory selection.

### Programmatic selection

Use the component ref to select a region, province, or comune. A child territory requires its parent to be selected first.

```tsx
import { useRef } from "react";
import { ItalyMap, type ItalyMapHandle } from "italy-map";

const mapRef = useRef<ItalyMapHandle>(null);

<ItalyMap ref={mapRef} regionSelection />;

mapRef.current?.selectTerritory({ level: "regions", id: "19" });
mapRef.current?.selectTerritory({ level: "provinces", id: "081" });
mapRef.current?.selectTerritory({ level: "comuni", id: "081001" });
mapRef.current?.selectTerritory(null); // Clear selection
```

## Camera and interaction

By default, selecting a territory or point navigates the camera. Set `autoNavigate={false}` to keep the current camera while retaining selection. Set `interactive={false}` to disable pan and zoom gestures.

| Prop | Default | Description |
| --- | ---: | --- |
| `regionSelectionZoom` | `6.7` | Region camera zoom or bounds mode |
| `provinceSelectionZoom` | `8` | Province camera zoom or bounds mode |
| `communeViewZoom` | `10` | Comune camera zoom or bounds mode |
| `pointSelectionMinZoom` | `10` without basemap; `12` with basemap | Minimum zoom when a point is selected |
| `boundsPadding` | Library default | Padding used when fitting the map overview or selected territory bounds |

`regionSelectionZoom`, `provinceSelectionZoom`, and `communeViewZoom` accept a number, `"default"`, or `"fitBounds"`. A number uses a fixed zoom. Omitting the prop or passing `"default"` uses the library constant. `"fitBounds"` fits the selected geometry to the viewport using `boundsPadding`. When multiple comuni are selected, their combined bounds are fitted.

```tsx
<ItalyMap
  regionSelection
  regionSelectionZoom="fitBounds"
  provinceSelectionZoom={8}
  communeViewZoom="default"
  boundsPadding={{ top: 60, right: 12, bottom: 12, left: 12 }}
/>
```

## Points

Pass points as longitude/latitude pairs. Invalid coordinates and duplicate IDs are ignored; the first valid point for an ID is retained.

```tsx
const points = [
  {
    id: "trapani-station",
    coordinates: [12.51, 38.02] as [number, number],
    label: "Trapani",
    description: "Railway station",
  },
];

<ItalyMap
  points={points}
  selectedPointId={selectedPointId}
  onPointSelect={setSelectedPointId}
  onVisiblePointsChange={setVisiblePointIds}
/>
```

Point clicks take priority over territory clicks. Selecting a point clears map-managed territory selection.

## Themes and styles

Built-in themes are exported from the package:

```tsx
import {
  biancoStyles,
  cartaStyles,
  celesteStyles,
  neroStyles,
  notturnoStyles,
} from "italy-map";
```

Override only the values you need:

```tsx
const customStyles = {
  ...cartaStyles,
  regions: {
    ...cartaStyles.regions,
    selectedFill: "#d85c45",
  },
};

<ItalyMap styles={customStyles} regionSelection />;
```

`defaultTerritoryStyles` exports the default map style. The deprecated aliases `blackStyles` and `whiteStyles` are also available.

For CSS-based applications, `applyTheme` applies theme values as CSS custom properties:

```ts
import { applyTheme } from "italy-map/theme";
import "italy-map/themes.css";

applyTheme("notturno", document.documentElement);
```

### Interface colors

Each built-in theme provides a `uiColors` palette for the surrounding application. MapLibre ignores these tokens. Use `applyTheme` for built-in themes or `themeToCssVariables(customStyles)` from `italy-map/theme` to generate custom CSS properties.

| UI role | Keys |
| --- | --- |
| Page, cards, and borders | `background`, `surface`, `panel`, `border` |
| Text and links | `text`, `panelText`, `hoverText` |
| Branding and active controls | `accent`, `selection` |

```css
.site-header {
  background: var(--italy-map-ui-colors-background);
  color: var(--italy-map-ui-colors-text);
}
.site-header a:hover {
  color: var(--italy-map-ui-colors-hover-text);
}
```

For the map itself, `regions.fillOpacity` multiplies the alpha of both `regions.fill` and `regions.selectedFill`. Hover and selection share the same color.

## Optional basemap

Set a Protomaps flavor and pass a browser-visible API key restricted to your allowed origins:

```tsx
<ItalyMap
  styles={{
    ...cartaStyles,
    basemap: "light",
    protomapsApiKey: import.meta.env.VITE_PROTOMAPS_API_KEY,
  }}
  regionSelection
/>
```

Available flavors are `none`, `light`, `dark`, `white`, `grayscale`, and `black`. Attribution is displayed when a basemap is enabled.

## Geography data

The initial map loads one GeoJSON file containing Italy's 20 regions. One regional fill layer handles normal, hover, and selected states. Initial bounds are precomputed. `onTerritoriesLoad` reports `regions`, `provinces`, and `comuni`. Detailed geography is loaded on demand and cached; applications do not need to provide GeoJSON for the standard hierarchy.

The library code is licensed under MIT. The bundled administrative boundary data is a separate work derived from ISTAT data and distributed under CC BY 4.0. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for attribution and source details.

## Public exports

The package exports `ItalyMap`, built-in styles and themes, `defaultTerritoryStyles`, and the public types `ItalyMapProps`, `ItalyMapHandle`, `ItalyMapStyles`, `ItalyMapUIColors`, `Territory`, `TerritoryLevel`, `MapPoint`, and related theme types. Theme CSS and the `applyTheme` helper are available through the `italy-map/themes.css` and `italy-map/theme` subpaths.
