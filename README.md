# Central City: your ERP, but alive

[![CI](https://github.com/Florian-Noever/BCCity/actions/workflows/ci.yml/badge.svg)](https://github.com/Florian-Noever/BCCity/actions/workflows/ci.yml)

Central City is a Microsoft Dynamics 365 Business Central extension that shows your company as a procedurally
generated 3D city. Customers are houses, shops and towers that grow with revenue. Vendors are factories, locations
are warehouses, bank accounts are banks and the company is the town hall. Postings, payments, emails and job queue
runs send vehicles through the streets. Unresolved problems stay visible as incidents until they are fixed in
Business Central.

![The demo city](docs/central-city.jpg)

The extension is read-only and respects Business Central permissions. Collecting the city's data never runs inside a
business transaction and never adds a `COMMIT` anywhere.

## Status

This is the v0.1 walking skeleton.

| Area | State |
| --- | --- |
| AL app | Committed-only incremental feed over item ledger entries and customer ledger entries, entity snapshot (customers with revenue, vendors, locations, bank accounts), navigation to posted documents, setup, permission sets, error isolation |
| Control add-in | District layout, autotiled roads, buildings chosen by entity kind and revenue tier, A* routing, vehicles per operation, breakdowns for failed events, HUD, ticker, info panel, demo mode |
| Tooling | Strict TypeScript and ESLint, unit tests, Playwright smoke tests, AL compile with all analyzers against BC 26 and BC 29, CI |
| Not yet | Vendor ledger, job queue and email sources, incident providers, day/night cycle, emergency vehicles, the sandbox traffic generator, AL test run inside a container |

The spike still has to confirm, in a BC 29 SaaS sandbox and a BC 26 on-prem container:

- the full-page `UserControlHost` page;
- WebGL inside the add-in iframe, in the browser and the mobile app;
- feed timing over a long soak test;
- the two-session reader tests;
- performance with thousands of buildings.

## Repository layout

```text
central-city/
├─ app/                 AL extension (IDs 60000-60099, namespace FlorianNoever.CentralCity)
│  └─ src/              Contract, ControlAddIn, Feed, Navigation, Permissions, Setup, Snapshot
├─ test-app/            AL tests (IDs 60100-60149) and the JSON contract fixtures shared with the TypeScript tests
├─ controladdin/        TypeScript control add-in (three.js, esbuild)
│  ├─ src/              app, contracts, domain (pure), host, render, sources, ui, util
│  ├─ assets/kenney/    curated Kenney models, palettes and licences
│  ├─ scripts/          esbuild build/serve and the model bake
│  ├─ dev/              standalone page and a fake Business Central host
│  ├─ test/  e2e/       Vitest unit tests and Playwright smoke tests
├─ scripts/             AL toolchain download and compile scripts
├─ docs/                README images
└─ .github/workflows/   CI
```

## Prerequisites

- Node.js 22.18 or later. Node 26 is recommended (see `controladdin/.nvmrc`). The build scripts are TypeScript files
  that Node runs directly.
- To compile the AL apps, either:
  - VS Code with the AL Language extension, or
  - on Linux, macOS and in CI: the .NET 8 runtime and Python 3. `scripts/compile-al.sh` downloads the compiler,
    the ALCops analyzers and the symbols.

## Control add-in

```bash
cd controladdin
npm ci
npm run dev          # http://127.0.0.1:5173/ shows the demo city
npm run check        # format check, lint, typecheck, unit tests, production build, knip
npm run test:e2e     # Playwright smoke tests: standalone demo and fake Business Central host
npm run build        # production bundle into app/src/ControlAddIn/dist
npm run assets       # bake the Kenney models again after changing assets/ or scripts/assets/
```

The dev page accepts a few query parameters:

- `?host=bc` replaces the demo with a fake Business Central host. It drives the real `bc-host` path: the same
  procedures, events and cursors that run inside Business Central.
- `&latency=<ms>` adds response latency to the fake host.
- `&errorRate=<0..1>` answers that share of the snapshot and feed requests with an error, to exercise the retry
  path.

The bundle embeds the baked models (`src/assets/generated/city-models.glb`) through esbuild's binary loader. It is
about 2.3 MiB, against a budget of 4 MiB that `scripts/build.ts` enforces. A unit test fails when the generated
models no longer match the Kenney sources or the bake scripts. In that case, run `npm run assets` and commit the
result.

## AL apps

Build the control add-in first: the AL control add-in references `app/src/ControlAddIn/dist/central-city.js`.

```bash
(cd controladdin && npm ci && npm run build)
scripts/compile-al.sh 26 lowest     # BC 26.0 symbols, the minimum supported version
scripts/compile-al.sh 29 highest    # newest BC 29 symbols
```

- Each run writes `.output/bc<major>-<lowest|highest>/CentralCity.app` and `CentralCityTests.app`, plus a SARIF
  error log for each.
- It compiles with CodeCop, UICop, PerTenantExtensionCop and ALCops (LinterCop, PlatformCop, ApplicationCop), and
  treats warnings as errors.
- To use other tool versions, set `AL_COMPILER_VERSION` and `ALCOPS_VERSION`.

In VS Code, open `central-city.code-workspace` and download symbols. `app/.vscode/launch.json` then publishes to a
sandbox and opens page 60000 "Central City". The test app needs a Business Central container or sandbox with the
test toolkit (Library Assert and Tests-TestLibraries).

| Permission set | Grants |
| --- | --- |
| `CC CITY VIEW` | Use the city |
| `CC CITY ADMIN` | Use the city and edit **Central City Setup** (mode, animation length, vehicle cap, poll intervals, rows per poll) |

## How it works

### The feed reads only committed data

- Each poll first reads `Database.MinimumActiveRowVersion()`.
- It then reads ledger rows past the last entry number, with `ReadUncommitted` isolation and security filtering.
- A row counts as committed only if its `SystemRowVersion` is below that mark.
- Uncommitted rows stay open and are checked again on the next poll. A document is never split across batches.
- A long transaction anywhere in the database delays events but never loses them. The batch reports the delay as a
  stall, which the HUD shows.

### The contract between AL and the add-in

| Direction | Members |
| --- | --- |
| Add-in raises in AL | `ControlReady`, `RequestEvents`, `RequestSnapshot`, `OpenRecord`, `ClientError` |
| AL calls in the add-in | `Initialize`, `LoadSnapshot`, `ReceiveEvents`, `SetLogLevel`, `SetIncludeTimestamp` |

- The payload shapes live in `controladdin/src/contracts/dto.ts` and are validated at runtime.
- The JSON fixtures in `test-app/fixtures` are checked by both the AL tests and the TypeScript tests.
- A Vitest test parses the AL control add-in and the contract enums, so names cannot drift apart.
- AL sends data, not visuals. The add-in decides which vehicle, building and route represent an event.

### TypeScript layers

ESLint enforces the layer boundaries:

- `domain` and `contracts` are pure TypeScript. They own the layout, roads, routing, traffic and growth.
- Only `render` imports three.js.
- `host` adapts Business Central (through `@floriannoever/bc-controladdin-helper`) or the standalone page.
- `sources` feed the city from Business Central or from the demo company.

### Models

`npm run assets` turns the Kenney GLBs into one bundle:

- It samples the palette textures into vertex colours.
- It bakes node transforms and joins each model into one primitive.
- It centres each model on its tile and fits it to the lot.

The renderer draws buildings, roads, trees and vehicles with a few `BatchedMesh`es and one flat-shaded material.
When WebGL runs on a software renderer, it turns off shadows and antialiasing so the city stays responsive. This
happens on CI runners and on virtual desktops without a GPU.

## License

Central City is licensed under the [MIT License](LICENSE). The bundled Kenney models keep their own CC0 licence,
described under Credits.

## Credits

The 3D models are from [Kenney](https://kenney.nl): City Kit (Commercial), City Kit (Suburban), City Kit
(Industrial), City Kit (Roads) and Car Kit. They are licensed under CC0 1.0; see the `License.txt` file in each
folder of `controladdin/assets/kenney/`.
