# Production Costing demo

The English workspace compares the expected cost of a concrete product with the reported cost of a production run. It uses the repository’s TypeScript costing engine and displays money in Saudi riyals (SAR).

## Run locally

Run the following command from the repository root with the project dependencies already available.

```powershell
npm run demo
```

Open the localhost URL printed by Vite. Run `npm run typecheck:demo` to check the demo types and `npm run demo:build` to create a production build in `demo/dist/`.

## Screen tour

| Screen | What to look for |
| --- | --- |
| **Dashboard** | Count products with calculated costs, compare their simple average and range, and search or filter by category. Open a product from the ranking or product table. Use **View as table** on any chart. The sample day bridge explains the gap between standard and actual cost. |
| **Standard Costs** | Search by product name or code and sort the cost columns. **Link overhead to production** spreads shift overhead and depreciation over the expected output. Open a product row for its details. |
| **Product Card** | Review the standard cost, suggested price, margin, and cost components. The recipe gives quantities for each layer, its yield, and material price per kilogram. **Print** opens the A4 layout. |
| **Daily Report** | Edit an invented shift and compare its costs with standard. Use the validation links to find the fields to review. Try **Submit report**, **Approve report**, and **Create reversal entry**. **Reset example** restores the starting report. |
| **Guide** | Follow the five-step walkthrough or search the glossary for definitions, calculations in words, and units. |

Each screen has a **How to read this page** panel. The information buttons explain individual measures. Cost displays are rounded for reading. A positive variance means actual is above standard (unfavorable).

## Data source and limits

- In development, the optional local catalog comes from `fixtures/mix.json`. The top bar shows **Local product data** when that catalog loads. When it is absent, the app uses its built-in examples and shows **Sample data (invented)**. Unreadable or invalid catalogs also fall back to the examples and show **Retry local product data**. The production bundle includes the invented catalog only.
- **Daily Report** and the Dashboard’s sample day always use invented production entries, mapped materials, and dated prices. Their source labels stay with the figures even when a local product catalog is displayed.
- Submission, approval, and reversal are demonstration actions in browser memory. Reloading restores the example. This demo has no login, database, or Oracle connection.

The [five-minute Arabic walkthrough](DEMO-SCRIPT-AR.md) gives the presenter the screen labels, figures to point out, and sample questions.
