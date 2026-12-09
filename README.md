# React Italy Map

An interactive React map of Italy with region, province, and comune boundaries. This repository contains the reusable `italy-map` library and a configurator that demonstrates the library through three map examples.

## Repository structure

- [`packages/italy-map`](packages/italy-map) — reusable library, public API, themes, and geography assets.
- [`apps/configurator`](apps/configurator) — configurator, map examples, and library documentation.

The library is the publishable package. The configurator is a separate app within this repository and can be deployed independently; it is not part of the npm package.

## Configurator and examples

| Route | What it shows | Initial theme |
| --- | --- | --- |
| `/` | Main map without the region list or station cards. The logo returns here. Map pan and zoom gestures are disabled. | Notturno |
| `/regions-list-example` | Map-based region and territory selection with a sidebar that displays the available nested territories. | Carta |
| `/train-stations-example` | Railway station points with a horizontally arranged card panel. The visible cards follow the map viewport; selecting a point zooms to it and shows its card. | Bianco |
| `/docs` | Library documentation, API reference, examples, and troubleshooting. | Library default |

Each map example enables territory selection in the map library. The configurator listens to selection and visibility callbacks to update its side panels and station cards.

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
