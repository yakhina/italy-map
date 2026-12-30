import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { defaultTerritoryStyles, ItalyMap, type ItalyMapHandle, type Territory } from "italy-map";
import { applyTheme, themeStyles } from "italy-map/theme";
import type { ItalyMapThemeId } from "italy-map/themes";
import "italy-map/style.css";
import "italy-map/themes.css";
import "./App.css";

const DocsPage = lazy(() => import("./DocsPage").then(({ DocsPage }) => ({ default: DocsPage })));
type StationExample = typeof import("./StationExample");

const defaultThemeId = defaultTerritoryStyles.stylesKey as ItalyMapThemeId;
const themeOptions = Object.values(themeStyles);
const protomapsApiKey = import.meta.env.VITE_PROTOMAPS_KEY;
type AppLanguage = "en" | "it";
type AppPage = "home" | "regions" | "stations" | "docs";
type PageTransitionPhase = "idle" | "leaving" | "entering";

const PAGE_FADE_OUT_DURATION = 120;
const PAGE_FADE_IN_DURATION = 220;

const defaultThemeByPage: Record<AppPage, ItalyMapThemeId> = {
  home: "notturno",
  regions: "carta",
  stations: "bianco",
  docs: defaultThemeId,
};

const basePath = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
const appRoutes: Record<AppPage, string> = {
  home: "/",
  regions: "/regions-list-example",
  stations: "/train-stations-example",
  docs: "/docs",
};
const pagePaths: Record<AppPage, string> = {
  home: basePath,
  regions: `${basePath}regions-list-example/`,
  stations: `${basePath}train-stations-example/`,
  docs: `${basePath}docs/`,
};

const interfaceCopy: Record<AppLanguage, {
  menuLabel: string;
  mapHome: string;
  themeLabel: string;
  mapLabel: string;
  territoryPanelLabel: string;
  visibleStationsLabel: string;
}> = {
  en: {
    menuLabel: "Main menu",
    mapHome: "React Italy Map home",
    themeLabel: "Map theme",
    mapLabel: "Interactive Italy map",
    territoryPanelLabel: "Selected area and territories",
    visibleStationsLabel: "Visible railway stations",
  },
  it: {
    menuLabel: "Menu principale",
    mapHome: "Home React Italy Map",
    themeLabel: "Tema della mappa",
    mapLabel: "Mappa interattiva dell'Italia",
    territoryPanelLabel: "Area selezionata e territori",
    visibleStationsLabel: "Stazioni ferroviarie visibili",
  },
};

function pageFromPath(path = window.location.pathname): AppPage {
  const basePrefix = basePath.replace(/\/+$/, "");
  const appPath = basePrefix && (path === basePrefix || path.startsWith(`${basePrefix}/`))
    ? path.slice(basePrefix.length) || "/"
    : path;
  const normalizedPath = appPath.replace(/\/+$/, "") || "/";
  return (Object.entries(appRoutes).find(([, route]) => route === normalizedPath)?.[0] as AppPage | undefined)
    ?? "home";
}

function navigateToPage(
  event: MouseEvent<HTMLAnchorElement>,
  path: string,
  onNavigate: (path: string) => void,
) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onNavigate(path);
}

/** Renders the map examples with library-managed territory selection and a listening sidebar. */
export default function App() {
  const appRoot = useRef<HTMLDivElement>(null);
  const territoryListRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<ItalyMapHandle>(null);
  const provincesByRegion = useRef<Record<string, Territory[]>>({});
  const selectedRegionIdRef = useRef<string | null>(null);
  const [visiblePointIds, setVisiblePointIds] = useState<string[]>([]);
  const [page, setPage] = useState<AppPage>(() => pageFromPath());
  const pageRef = useRef(page);
  const pageTransitionPhaseRef = useRef<PageTransitionPhase>("idle");
  const pageTransitionTimer = useRef<number | null>(null);
  const [pageTransitionPhase, setPageTransitionPhase] = useState<PageTransitionPhase>("idle");
  const [language] = useState<AppLanguage>("en");
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [selectedTerritories, setSelectedTerritories] = useState<Territory[]>([]);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [selectedThemeId, setSelectedThemeId] = useState<ItalyMapThemeId>(() => defaultThemeByPage[pageFromPath()]);
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [regionNames, setRegionNames] = useState<Record<string, string>>({});
  const selectedRegionName = useRef<string | null>(null);
  const [panelTitle, setPanelTitle] = useState<string | null>(null);
  const [isTerritoryPanelOpen, setIsTerritoryPanelOpen] = useState(false);
  const selectedComuneId = selectedTerritories.find(territory => territory.level === "comuni")?.id;
  const [stationExample, setStationExample] = useState<StationExample | null>(null);
  const [stationLoadFailed, setStationLoadFailed] = useState(false);
  useEffect(() => {
    if (page !== "stations" || stationExample) return;
    let active = true;
    import("./StationExample").then(
      module => { if (active) setStationExample(module); },
      () => { if (active) setStationLoadFailed(true); },
    );
    return () => { active = false; };
  }, [page, stationExample]);

  const activeTheme = themeStyles[selectedThemeId];
  const activeMapStyles = { ...activeTheme, protomapsApiKey, language };
  const copy = interfaceCopy[language];
  const panelStyles = {
    "--territory-panel-selected-fill": activeTheme.regions?.selectedFill ?? "",
    "--territory-panel-territory-fill": activeTheme.regions?.fill ?? "",
    "--territory-panel-background": activeTheme.background?.color ?? "",
    "--territory-panel-text": activeTheme.regions?.territoryLabels?.textColor ?? "",
  } as CSSProperties;
  const isTerritoryPanelVisible = page === "regions" && isTerritoryPanelOpen;

  function transitionToPage(nextPage: AppPage) {
    if (pageTransitionTimer.current !== null) {
      window.clearTimeout(pageTransitionTimer.current);
      pageTransitionTimer.current = null;
    }

    if (nextPage === pageRef.current) {
      if (pageTransitionPhaseRef.current === "idle") return;
      pageTransitionPhaseRef.current = "entering";
      setPageTransitionPhase("entering");
      pageTransitionTimer.current = window.setTimeout(() => {
        pageTransitionPhaseRef.current = "idle";
        setPageTransitionPhase("idle");
        pageTransitionTimer.current = null;
      }, PAGE_FADE_IN_DURATION);
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pageRef.current = nextPage;
      setPage(nextPage);
      pageTransitionPhaseRef.current = "idle";
      setPageTransitionPhase("idle");
      return;
    }

    pageTransitionPhaseRef.current = "leaving";
    setPageTransitionPhase("leaving");
    pageTransitionTimer.current = window.setTimeout(() => {
      pageRef.current = nextPage;
      setPage(nextPage);
      pageTransitionPhaseRef.current = "entering";
      setPageTransitionPhase("entering");
      pageTransitionTimer.current = window.setTimeout(() => {
        pageTransitionPhaseRef.current = "idle";
        setPageTransitionPhase("idle");
        pageTransitionTimer.current = null;
      }, PAGE_FADE_IN_DURATION);
    }, PAGE_FADE_OUT_DURATION);
  }

  function navigateToPath(path: string) {
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
    transitionToPage(pageFromPath(path));
  }

  useLayoutEffect(() => {
    if (appRoot.current) applyTheme(activeTheme.stylesKey ?? selectedThemeId, appRoot.current);
  }, [activeTheme, selectedThemeId]);

  useEffect(() => {
    const syncPage = () => transitionToPage(pageFromPath());
    window.addEventListener("popstate", syncPage);
    return () => window.removeEventListener("popstate", syncPage);
  }, []);

  useEffect(() => () => {
    if (pageTransitionTimer.current !== null) window.clearTimeout(pageTransitionTimer.current);
  }, []);

  useEffect(() => {
    setSelectedThemeId(defaultThemeByPage[page]);
    setSelectedPointId(null);
    if (page === "docs") {
      selectedRegionIdRef.current = null;
      selectedRegionName.current = null;
      setSelectedRegionId(null);
      setSelectedTerritories([]);
      setTerritories([]);
      setPanelTitle(null);
      setIsTerritoryPanelOpen(false);
    }
  }, [page]);

  useEffect(() => {
    setIsTerritoryPanelOpen(page === "regions" && selectedRegionId !== null);
  }, [page, selectedRegionId]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    if (!selectedComuneId) return;

    const list = territoryListRef.current;
    const selectedRow = list && Array.from(list.children).find(
      row => row instanceof HTMLElement && row.dataset.territoryId === selectedComuneId,
    );
    if (!list || !(selectedRow instanceof HTMLElement)) return;

    const listBounds = list.getBoundingClientRect();
    const rowBounds = selectedRow.getBoundingClientRect();
    const top = rowBounds.top < listBounds.top
      ? list.scrollTop + rowBounds.top - listBounds.top
      : rowBounds.bottom > listBounds.bottom
        ? list.scrollTop + rowBounds.bottom - listBounds.bottom
        : list.scrollTop;
    const left = rowBounds.left < listBounds.left
      ? list.scrollLeft + rowBounds.left - listBounds.left
      : rowBounds.right > listBounds.right
        ? list.scrollLeft + rowBounds.right - listBounds.right
        : list.scrollLeft;

    list.scrollTo({ top, left, behavior: "smooth" });
  }, [selectedComuneId]);

  return (
    <div className="app-shell" ref={appRoot}>
      <header className="site-header">
        <div className="site-header__inner">
          <a
            className="site-logo"
            href={pagePaths.home}
            aria-label={copy.mapHome}
            onClick={event => navigateToPage(event, pagePaths.home, navigateToPath)}
          >React Italy Map</a>
          <nav className="site-menu" aria-label={copy.menuLabel}>
            <a
              className="site-nav-link"
              href={pagePaths.regions}
              aria-current={page === "regions" ? "page" : undefined}
              onClick={event => navigateToPage(event, pagePaths.regions, navigateToPath)}
            >{appRoutes.regions}</a>
            <a
              className="site-nav-link"
              href={pagePaths.stations}
              aria-current={page === "stations" ? "page" : undefined}
              onClick={event => navigateToPage(event, pagePaths.stations, navigateToPath)}
            >{appRoutes.stations}</a>
            <a
              className="site-nav-link"
              href={pagePaths.docs}
              aria-current={page === "docs" ? "page" : undefined}
              onClick={event => navigateToPage(event, pagePaths.docs, navigateToPath)}
            >{appRoutes.docs}</a>
          </nav>
          <div className="site-controls">
            <label className="visually-hidden" htmlFor="theme-select">{copy.themeLabel}</label>
            <select
              id="theme-select"
              className="theme-select"
              value={selectedThemeId}
              onChange={event => setSelectedThemeId(event.currentTarget.value as ItalyMapThemeId)}
            >
              {themeOptions.map(theme => (
                <option key={theme.stylesKey} value={theme.stylesKey}>
                  {theme.stylesName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>
      <div
        className={`page-surface page-surface--${pageTransitionPhase}`}
        inert={pageTransitionPhase !== "idle"}
        aria-busy={pageTransitionPhase !== "idle"}
      >
      {page === "docs" ? (
        <Suspense fallback={<div role="status">Loading documentation…</div>}>
          <DocsPage />
        </Suspense>
      ) : (
      <main className={`map-stage${isTerritoryPanelVisible ? " map-stage--has-selection" : ""}`} aria-label={copy.mapLabel}>
        <aside
          className={`territory-panel${isTerritoryPanelVisible ? " territory-panel--open" : ""}`}
          aria-label={copy.territoryPanelLabel}
          aria-hidden={!isTerritoryPanelVisible}
          inert={!isTerritoryPanelVisible}
          style={panelStyles}
        >
          <div className="territory-panel__content">
            <div className="territory-panel__heading">{panelTitle}</div>
            <div className="territory-panel__list" ref={territoryListRef} aria-live="polite">
              {territories.map(item => {
                const isSelected = selectedTerritories.some(territory => territory.level === item.level && territory.id === item.id);
                return (
                  <div
                    className={`territory-panel__item${isSelected ? " territory-panel__item--selected" : ""}`}
                    key={item.id}
                    data-territory-id={item.id}
                  >
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
        <div className="map-stage__map">
          <ItalyMap
            ref={mapRef}
            styles={activeMapStyles}
            regionSelection
            provinceSelectionZoom={10}
            communeViewZoom={11}
            pointSelectionMinZoom={14}
            onRegionSelect={id => {
              if (id === null) {
                selectedRegionIdRef.current = null;
                selectedRegionName.current = null;
                setPanelTitle(null);
                setTerritories([]);
                setIsTerritoryPanelOpen(false);
                setSelectedRegionId(null);
              } else {
                selectedRegionIdRef.current = id;
                selectedRegionName.current = regionNames[id] ?? id;
                setPanelTitle(selectedRegionName.current);
                setTerritories([]);
                setIsTerritoryPanelOpen(page === "regions");
                setSelectedRegionId(id);
              }
              setSelectedTerritories([]);
              setSelectedPointId(null);
            }}
            onTerritoriesLoad={(level, territories) => {
              if (level === "provinces" && selectedRegionIdRef.current) {
                provincesByRegion.current[selectedRegionIdRef.current] = territories;
              }
              setTerritories(territories);
              if (level === "regions") {
                setRegionNames(Object.fromEntries(territories.map(region => [region.id, region.label ?? region.id])));
              }
            }}
            onTerritoriesChange={(selection, territory) => {
              setSelectedPointId(null);
              setSelectedTerritories(selection);
              if (territory.level === "provinces") {
                const hasProvinceSelection = selection.some(item => item.level === "provinces");
                if (hasProvinceSelection) {
                  setPanelTitle(territory.label ?? "");
                  setTerritories([]);
                  setIsTerritoryPanelOpen(page === "regions");
                } else {
                  setPanelTitle(selectedRegionName.current);
                  setTerritories(provincesByRegion.current[selectedRegionIdRef.current ?? ""] ?? []);
                  setIsTerritoryPanelOpen(page === "regions");
                }
              }
            }}
            points={page === "stations" ? stationExample?.stations ?? [] : []}
            selectedPointId={selectedPointId}
            onPointSelect={id => setSelectedPointId(current => current === id ? null : id)}
            onVisiblePointsChange={setVisiblePointIds}
            interactive={page !== "home"}
            countryBoundsPadding={{top: 60, left: 4, right: 4, bottom: (page === "stations" ? 180 : 4)}}
            autoNavigate
          />
        </div>
        {page === "stations" && stationExample && (
          <stationExample.StationPanel
            visiblePointIds={visiblePointIds}
            selectedPointId={selectedPointId}
            label={copy.visibleStationsLabel}
          />
        )}
        {page === "stations" && !stationExample && stationLoadFailed && <div role="alert">Unable to load stations.</div>}
      </main>
      )}
      </div>
    </div>
  );
}
