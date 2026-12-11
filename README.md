# React Italy Map

**[Open the live examples and documentation](https://yakhina.github.io/italy-map/)**

An interactive React map of Italy with region, province, and comune boundaries. This repository contains the reusable `italy-map` library and a separate app with map examples and library documentation.

## Possible use cases

The map can connect geographic selection with content related to places or territories. The examples below use railway stations as sample point data, but the same card and map patterns can be adapted to hotels, events, apartments, or other location-based categories.

### [Location cards for map points ↗](https://yakhina.github.io/italy-map/train-stations-example/)

[![Railway stations example](./apps/configurator/src/assets/preview/preview-01.webp)](https://yakhina.github.io/italy-map/train-stations-example/)

### [Geographic selection with a linked list ↗](https://yakhina.github.io/italy-map/regions-list-example/)

[![Region list example](./apps/configurator/src/assets/preview/preview-02.webp)](https://yakhina.github.io/italy-map/regions-list-example/)

## [Documentation and API reference ↗](https://yakhina.github.io/italy-map/docs/)

[![Documentation](./apps/configurator/src/assets/preview/preview-03.webp)](https://yakhina.github.io/italy-map/docs/)

## Repository structure

- [`packages/italy-map`](packages/italy-map) — reusable library, public API, themes, and geography assets.
- Examples and documentation — a separate app in this repository, deployed independently from the npm package.

The library is the publishable package. The examples and documentation are not part of the npm package.

## Examples and documentation

| Route | What it shows | Initial theme |
| --- | --- | --- |
| `/` | Main map without the region list or station cards. The logo returns here. Map pan and zoom gestures are disabled. | Notturno |
| `/regions-list-example` | Map-based region and territory selection with a sidebar that displays the available nested territories. | Carta |
| `/train-stations-example` | Railway station points with a horizontally arranged card panel. The visible cards follow the map viewport; selecting a point zooms to it and shows its card. | Bianco |
| `/docs` | Library documentation, API reference, examples, and troubleshooting. | Library default |

Each map example enables territory selection in the map library. The examples app listens to selection and visibility callbacks to update the territory list and station cards.

## Run locally

```bash
npm install
npm run dev
```

Build both workspaces:

```bash
npm run build
```

Run the existing test suites:

```bash
npm test
```

## Library documentation

See [`packages/italy-map/README.md`](packages/italy-map/README.md) for installing and using the library, selection behavior, camera options, themes, points, and package exports.
