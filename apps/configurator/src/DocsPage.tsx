import { useEffect, useRef, useState } from "react";
import { themeStyles } from "italy-map/theme";
import "./DocsPage.css";

const sections = [
  ["overview", "Overview"],
  ["quick-start", "Quick start"],
  ["selection", "Selection"],
  ["navigation", "Navigation"],
  ["points", "Points"],
  ["styles", "Styles and themes"],
  ["basemap", "Basemap"],
  ["data", "Data and loading"],
  ["api", "API reference"],
  ["troubleshooting", "Troubleshooting"],
] as const;

const installCommand = "npm install italy-map maplibre-gl";
const pagesBasePath = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const quickStartCode = `import { useRef } from "react";
import { ItalyMap, notturnoStyles, type ItalyMapHandle } from "italy-map";
import "italy-map/style.css";
import "italy-map/themes.css";

export function MapExample() {
  const mapRef = useRef<ItalyMapHandle>(null);

  return (
    <div style={{ width: "100%", height: "100vh" }}>
      <ItalyMap
        ref={mapRef}
        styles={notturnoStyles}
        regionSelection
        onRegionSelect={regionId => console.log(regionId)}
      />
    </div>
  );
}`;

const controlledCode = `const [regionId, setRegionId] = useState<string | null>(null);
const [territories, setTerritories] = useState<Territory[]>([]);

<ItalyMap
  selectedRegionId={regionId}
  selectedTerritories={territories}
  onRegionSelect={setRegionId}
  onTerritoriesChange={setTerritories}
/>`;

const internalCode = `<ItalyMap
  regionSelection
  onRegionSelect={regionId => setRegionId(regionId)}
  onTerritoriesChange={(selection, changedTerritory) => {
    setTerritories(selection);
  }}
/>`;

const imperativeCode = `mapRef.current?.selectTerritory({ level: "regions", id: "19" });
mapRef.current?.selectTerritory({ level: "provinces", id: "081" });
mapRef.current?.selectTerritory({ level: "comuni", id: "081001" });
mapRef.current?.selectTerritory(null); // clear selection`;

const navigationCode = `<ItalyMap
  regionSelection
  regionSelectionZoom="fitBounds"
  provinceSelectionZoom={8}
  communeViewZoom="default"
  boundsPadding={{ top: 60, right: 12, bottom: 12, left: 12 }}
/>`;

const pointsCode = `const points = [
  {
    id: "trapani-station",
    coordinates: [12.51, 38.02], // [longitude, latitude]
    label: "Trapani",
    description: "Railway station",
  },
];

<ItalyMap
  points={points}
  selectedPointId={selectedPointId}
  onPointSelect={setSelectedPointId}
  onVisiblePointsChange={setVisiblePointIds}
/>`;

const basemapCode = `<ItalyMap
  styles={{
    ...cartaStyles,
    basemap: "light",
    protomapsApiKey: import.meta.env.VITE_PROTOMAPS_API_KEY,
  }}
/>`;

const selectionRows = [
  ["regionSelection", "Enables selection managed by the map. When omitted, the legacy controlled API is used."],
  ["selectedRegionId", "Selected region ID for the legacy controlled API."],
  ["selectedTerritories", "Selected provinces and comuni for the legacy controlled API."],
  ["onRegionSelect", "Called with the selected region ID, or null when cleared."],
  ["onTerritoriesChange", "Called with the next selection and the territory changed by the click."],
  ["onTerritoriesLoad", "Reports the available regions, provinces, and comuni as they load."],
] as const;

const apiRows = [
  ["styles", "ItalyMapStyles", "Territory styles, theme, labels, points, and optional basemap."],
  ["regionSelection", "boolean", "Enables map-managed territory selection when true."],
  ["selectedRegionId", "string | null", "Controlled selected region; used when regionSelection is omitted."],
  ["selectedTerritories", "Territory[]", "Controlled province/comune selection; used when regionSelection is omitted."],
  ["onRegionSelect", "(id: string | null) => void", "Reports region selection and clearing."],
  ["onTerritoriesChange", "(selection, changed) => void", "Reports province/comune selection changes."],
  ["onTerritoriesLoad", "(level, territories) => void", "Reports loaded territory options and metadata."],
  ["points", "MapPoint[]", "Point features with unique IDs and [longitude, latitude] coordinates."],
  ["selectedPointId", "string | null", "ID of the point shown as selected."],
  ["onPointSelect", "(id: string) => void", "Called when a point is clicked."],
  ["onVisiblePointsChange", "(ids: string[]) => void", "Reports valid point IDs inside the viewport."],
  ["regionSelectionZoom", 'number | "default" | "fitBounds"', "Region camera mode. Default: 6.7."],
  ["provinceSelectionZoom", 'number | "default" | "fitBounds"', "Province camera mode. Default: 8."],
  ["communeViewZoom", 'number | "default" | "fitBounds"', "Comune camera mode. Default: 10."],
  ["pointSelectionMinZoom", "number", "Overrides the minimum point zoom. Defaults: 10 without basemap, 12 with basemap."],
  ["autoNavigate", "boolean", "Set false to keep the camera where it is when selection changes."],
  ["interactive", "boolean", "Set false to disable map pan and zoom gestures."],
  ["boundsPadding", "number | PaddingOptions", "Padding applied when fitting the map overview or selected territory bounds."],
] as const;

function CodeBlock({ children }: { children: string }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const resetTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
  }, []);

  async function copyCode() {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);

    try {
      await navigator.clipboard.writeText(children);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }

    resetTimer.current = window.setTimeout(() => {
      setCopyStatus("idle");
      resetTimer.current = null;
    }, 1800);
  }

  const buttonLabel = copyStatus === "copied" ? "Copied" : copyStatus === "failed" ? "Copy failed" : "Copy";

  return (
    <div className="docs-code-block">
      <div className="docs-code-block__toolbar">
        <button
          className="docs-code-copy"
          type="button"
          aria-label={copyStatus === "idle" ? "Copy code" : buttonLabel}
          onClick={copyCode}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
            <rect x="5.25" y="2.25" width="8.5" height="10.5" rx="1.25" />
            <path d="M10.75 13.75H3.5A1.25 1.25 0 0 1 2.25 12.5V4.75" />
          </svg>
          <span>{buttonLabel}</span>
        </button>
      </div>
      <pre className="docs-code"><code>{children}</code></pre>
      <span className="visually-hidden" aria-live="polite">{copyStatus === "copied" ? "Code copied to clipboard" : copyStatus === "failed" ? "Could not copy code" : ""}</span>
    </div>
  );
}

export function DocsPage() {
  return (
    <main className="docs-page" aria-label="Documentation">
      <aside className="docs-sidebar" aria-label="Documentation sections">
        <div className="docs-sidebar__title">On this page</div>
        <nav className="docs-sidebar__nav">
          {sections.map(([id, label]) => <a href={`#${id}`} key={id}>{label}</a>)}
        </nav>
        
      </aside>

      <div className="docs-scroll-area">
        <article className="docs-article">
          <header className="docs-hero" id="overview">
            <div className="docs-eyebrow">React component library</div>
            <h1>React Italy Map</h1>
            <p className="docs-lead">
              An interactive map of Italy with region, province, and comune boundaries, built-in selection,
              points, themes, and optional MapLibre basemaps.
            </p>
            <div className="docs-hero__actions">
              <a className="docs-button docs-button--primary" href="#quick-start">Get started <span aria-hidden="true">↘</span></a>
              <a className="docs-button" href={`${pagesBasePath}regions-list-example/`}>View examples <span aria-hidden="true">↗</span></a>
            </div>
            <div className="docs-feature-grid">
              <div><strong>20 regions</strong><span>Italy at a glance</span></div>
              <div><strong>3 territory levels</strong><span>Regions to comuni</span></div>
              <div><strong>MapLibre GL</strong><span>Optional basemap</span></div>
            </div>
          </header>

          <section className="docs-section" id="quick-start">
            <div className="docs-section__heading"><span>01</span><h2>Quick start</h2></div>
            <p>Install the library and MapLibre, import the package styles, and give the map container a height.</p>
            <CodeBlock>{installCommand}</CodeBlock>
            <CodeBlock>{quickStartCode}</CodeBlock>
            <div className="docs-callout">
              <strong>Container height is required.</strong>
              <span>The map fills its parent. If the parent has no height, the map will not be visible.</span>
            </div>
          </section>

          <section className="docs-section" id="selection">
            <div className="docs-section__heading"><span>02</span><h2>Selection</h2></div>
            <p>
              The map supports an internal selection mode and the earlier controlled mode. They are selected by
              whether <code>regionSelection</code> is true or omitted.
            </p>
            <div className="docs-mode-grid">
              <div className="docs-card">
                <div className="docs-card__eyebrow">Recommended</div>
                <h3>Map-managed selection</h3>
                <p>Set <code>regionSelection</code>. The map updates its selection on clicks and reports changes through callbacks.</p>
                <CodeBlock>{internalCode}</CodeBlock>
              </div>
              <div className="docs-card">
                <div className="docs-card__eyebrow">Controlled</div>
                <h3>Application-managed selection</h3>
                <p>Omit <code>regionSelection</code>, then pass the selected IDs and update them from callbacks.</p>
                <CodeBlock>{controlledCode}</CodeBlock>
              </div>
            </div>
            <h3>Programmatic selection</h3>
            <p>The ref method uses the same hierarchy: choose a region before its province, and a province before its comune. Pass <code>null</code> to clear.</p>
            <CodeBlock>{imperativeCode}</CodeBlock>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead><tr><th>Prop</th><th>Purpose</th></tr></thead>
                <tbody>{selectionRows.map(([name, purpose]) => <tr key={name}><td><code>{name}</code></td><td>{purpose}</td></tr>)}</tbody>
              </table>
            </div>
          </section>

          <section className="docs-section" id="navigation">
            <div className="docs-section__heading"><span>03</span><h2>Navigation</h2></div>
            <p>By default, selecting an area or point moves the camera to it. Territory zoom props accept a number for a fixed zoom, <code>"default"</code> for the library constant, or <code>"fitBounds"</code> to fit the selected geometry to the viewport.</p>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead><tr><th>Selection</th><th>Default zoom</th><th>Override</th></tr></thead>
                <tbody>
                  <tr><td>Region</td><td>6.7</td><td><code>regionSelectionZoom</code></td></tr>
                  <tr><td>Province</td><td>8</td><td><code>provinceSelectionZoom</code></td></tr>
                  <tr><td>Comune</td><td>10</td><td><code>communeViewZoom</code></td></tr>
                  <tr><td>Point minimum</td><td>10, or 12 with basemap</td><td><code>pointSelectionMinZoom</code></td></tr>
                </tbody>
              </table>
            </div>
            <p>Omitting a territory zoom prop also uses its default. In <code>"fitBounds"</code> mode, <code>boundsPadding</code> applies to the selected territory. Multiple selected comuni are fitted together.</p>
            <CodeBlock>{navigationCode}</CodeBlock>
            <p><code>autoNavigate={"{false}"}</code> disables camera movement while preserving selection. <code>interactive={"{false}"}</code> disables pan and zoom gestures; map selection remains available.</p>
          </section>

          <section className="docs-section" id="points">
            <div className="docs-section__heading"><span>04</span><h2>Points</h2></div>
            <p>Points use unique IDs and longitude/latitude coordinates. Invalid or duplicate points are ignored; the first valid point for an ID is retained.</p>
            <CodeBlock>{pointsCode}</CodeBlock>
            <div className="docs-callout">
              <strong>Click behavior</strong>
              <span>Point hits take priority over territory hits. Selecting a point clears the map-managed territory selection.</span>
            </div>
          </section>

          <section className="docs-section" id="styles">
            <div className="docs-section__heading"><span>05</span><h2>Styles and themes</h2></div>
            <p>Built-in themes are exported from the package. The theme selector in the site header also changes the colors of this documentation page.</p>
            <div className="docs-theme-grid">
              {Object.values(themeStyles).map(theme => (
                <div className="docs-theme-card" key={theme.stylesKey}>
                  <div className="docs-theme-card__swatches" aria-hidden="true">
                    <span style={{ background: theme.uiColors.background }} />
                    <span style={{ background: theme.uiColors.panel, borderColor: theme.uiColors.border }} />
                    <span style={{ background: theme.uiColors.selection }} />
                  </div>
                  <strong>{theme.stylesName}</strong>
                  <code>{theme.stylesKey}</code>
                </div>
              ))}
            </div>
            <p>Spread a theme to customize fills, labels, and points. You can set borders separately for regions, provinces, and comuni.</p>
            <CodeBlock>{`import { cartaStyles } from "italy-map";

const mapStyles = {
  ...cartaStyles,
  regions: {
    ...cartaStyles.regions,
    selectedFill: "#d85c45",
    territoryLabels: {
      ...cartaStyles.regions.territoryLabels,
      show: true,
    },
  },
};`}</CodeBlock>
            <p><code>regions.fillOpacity</code> applies to both the default fill and the hover or selection color. It multiplies the alpha of each color.</p>
            <h3>Interface colors</h3>
            <p>Use <code>uiColors</code> for the header, navigation, panels, and cards. Changing these colors leaves the map layers untouched.</p>
            <p>Each theme provides <code>background</code>, <code>surface</code>, <code>panel</code>, <code>border</code>, <code>text</code>, <code>panelText</code>, <code>hoverText</code>, <code>accent</code>, and <code>selection</code>.</p>
            <CodeBlock>{`import { applyTheme } from "italy-map/theme";
import "italy-map/themes.css";

applyTheme("carta", document.documentElement);`}</CodeBlock>
            <CodeBlock>{`.site-header {
  background: var(--italy-map-ui-colors-background);
  color: var(--italy-map-ui-colors-text);
}
.site-header a:hover {
  color: var(--italy-map-ui-colors-hover-text);
}`}</CodeBlock>
          </section>

          <section className="docs-section" id="basemap">
            <div className="docs-section__heading"><span>06</span><h2>Basemap</h2></div>
            <p>Basemaps are optional. Set a Protomaps flavor and provide a browser-visible API key restricted to your allowed origins.</p>
            <CodeBlock>{basemapCode}</CodeBlock>
            <div className="docs-callout">
              <strong>Attribution stays visible.</strong>
              <span>The map displays the required MapLibre and basemap/source credits when a basemap is enabled.</span>
            </div>
          </section>

          <section className="docs-section" id="data">
            <div className="docs-section__heading"><span>07</span><h2>Data and loading</h2></div>
            <p>One GeoJSON file supplies all 20 regions. The library includes precomputed bounds and draws a single regional fill layer. Applications do not need to provide their own GeoJSON for Italy's standard region → province → comune hierarchy.</p>
            <div className="docs-data-flow">
              <div><span>Initial load</span><strong>20 regions</strong></div>
              <i aria-hidden="true">→</i>
              <div><span>Select a region</span><strong>That region's provinces</strong></div>
              <i aria-hidden="true">→</i>
              <div><span>Select a province</span><strong>That province's comuni</strong></div>
            </div>
            <p>Detailed geography is loaded on demand and cached. <code>onTerritoriesLoad</code> reports the available territories for each loaded level.</p>
          </section>

          <section className="docs-section" id="api">
            <div className="docs-section__heading"><span>08</span><h2>API reference</h2></div>
            <p>All public types are exported from <code>italy-map</code>. The complete prop and handle types are <code>ItalyMapProps</code> and <code>ItalyMapHandle</code>.</p>
            <div className="docs-table-wrap">
              <table className="docs-table docs-table--api">
                <thead><tr><th>Prop</th><th>Type</th><th>Description</th></tr></thead>
                <tbody>{apiRows.map(([name, type, description]) => <tr key={name}><td><code>{name}</code></td><td><code>{type}</code></td><td>{description}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="docs-api-types">
              <span><code>Territory</code> — selected geography item</span>
              <span><code>TerritoryLevel</code> — regions, provinces, comuni</span>
              <span><code>ItalyMapUIColors</code> — interface palette for a theme</span>
              <span><code>MapPoint</code> — map point and metadata</span>
              <span><code>ItalyMapThemeId</code> — nero, bianco, celeste, carta, notturno</span>
            </div>
          </section>

          <section className="docs-section" id="troubleshooting">
            <div className="docs-section__heading"><span>09</span><h2>Troubleshooting</h2></div>
            <div className="docs-faq">
              <details><summary>The map area is blank</summary><p>Set an explicit height on the map's parent and import <code>italy-map/style.css</code>.</p></details>
              <details><summary>The basemap does not appear</summary><p>Check that the flavor is supported, the API key is present, and its origin restrictions include your app.</p></details>
              <details><summary>The camera does not move after selection</summary><p>Check whether <code>autoNavigate</code> is false. Camera zoom props override the defaults.</p></details>
              <details><summary>Province or comune data is missing</summary><p>Child levels load only after their parent is selected. Use <code>onTerritoriesLoad</code> and the accessible map error alert to inspect loading.</p></details>
            </div>
          </section>

          <footer className="docs-footer">
            <span>React Italy Map</span>
            <a href={`${pagesBasePath}train-stations-example/`}>Explore the station example <span aria-hidden="true">↗</span></a>
          </footer>
        </article>
      </div>
    </main>
  );
}
