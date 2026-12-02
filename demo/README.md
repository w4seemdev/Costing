# Production Costing demo

The English, left-to-right workspace runs on Vite, React, and TypeScript. It covers the Dashboard, Standard Costs, Product Card, and Daily Report.

## Run locally

Run this command from the repository root.

```powershell
npm run demo
```

Open the local URL printed by Vite. Use `npm run typecheck:demo` to check the demo types and `npm run demo:build` to build into `demo/dist/`.

## Product and report data

The development server uses `fixtures/mix.json` when the file exists and the catalog parses. The top bar displays **Local product data**. If the file is absent, unreadable, or invalid, it displays **Sample data (invented)** and uses the invented product catalog. The production bundle contains the sample catalog only.

Daily Report always uses invented production inputs, material mappings, and dated prices. Submitting, approving, and creating a reversal are in-memory actions. Refreshing the page restores the example. The Product Card includes a print layout.

Use the [Arabic presenter walkthrough](DEMO-SCRIPT-AR.md) for the five-minute demonstration.
