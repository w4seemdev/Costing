# Arabic RTL costing demo

The demo uses Vite, React, and TypeScript, replacing the earlier Next.js plan. The four tabs cover the dashboard, standard costs, the product cost card, and the daily report. The interface uses Arabic labels, Western digits, two decimals for money, and local system fonts.

## Run from the repository root

```powershell
npm run demo
npm run typecheck:demo
npm run demo:build
```

Open the local URL printed by Vite. The build writes to `demo/dist/`.

## Sample report and local catalog

The invented product catalog and production report are in `src/data/sample.ts`. The workbook comparison fields in the sample products are placeholders for the fixture shape. The costing screens calculate their results with the engine.

In development, the app requests `GET /api/mix`. The Vite plugin serves `../fixtures/mix.json` if present and returns 404 if absent. A missing, unreadable, or invalid fixture falls back to the sample catalog with the banner **بيانات تجريبية (مخترعة)**. Production builds contain the invented catalog and sample report. The fixture endpoint runs only in the dev server.

The daily report always uses its invented product, material mappings, and dated prices. The overhead toggle applies across the screens. Draft edits and submission are held in the current browser session in React state. Reloading restores the sample report.
