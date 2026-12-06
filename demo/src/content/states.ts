interface StateCopy {
  title: string;
  description: string;
}

export const states = {
  catalogLoading: {
    title: 'Loading product data',
    description: 'Wait while the app checks for a local product file.',
  },
  catalogRetrying: {
    title: 'Checking for local product data again',
    description: 'Wait for the check to finish. The invented examples remain available.',
  },
  catalogLoadFailed: {
    title: 'Local product data could not load',
    description: 'Check the local product file and retry, or continue with the invented examples.',
  },
  catalogEmpty: {
    title: 'No products are available',
    description: 'Check the data source in the page header. If you use local product data, add products to the file and reload.',
  },
  standardSearchEmpty: {
    title: 'No products match your search',
    description: 'Try another name or code, or clear the search to see every product.',
  },
  dashboardFilterEmpty: {
    title: 'No products match the current filters',
    description: 'Clear the search or category filter to see more products.',
  },
  dashboardPartialCosts: {
    title: 'Some products have no standard cost',
    description: 'Open Standard Costs to see which products need their cost inputs reviewed.',
  },
  standardCostMissing: {
    title: 'Standard cost is unavailable',
    description: 'Review the recipe and cost inputs, or select another product to compare costs.',
  },
  recipeEmpty: {
    title: 'No recipe materials are listed',
    description: 'Select another product to see the material quantities and prices used in its recipe.',
  },
  rankingEmpty: {
    title: 'Product costs cannot be ranked',
    description: 'Change the filters to show at least two products with calculated costs. At least one cost must be above zero.',
  },
  compositionEmpty: {
    title: 'No calculated costs to break down',
    description: 'Open Standard Costs to find a product with a calculated cost.',
  },
  compositionZero: {
    title: 'Every cost component is zero',
    description: 'Review the cost breakdown or choose a product with a positive cost to see the component shares.',
  },
  sampleBridgeUnavailable: {
    title: 'The sample day cannot be compared',
    description: 'Open Daily Report to review the sample inputs and cost comparison.',
  },
  sampleContributorsUnavailable: {
    title: 'Sample material variances are unavailable',
    description: 'Open Daily Report to review the sample materials and calculation messages.',
  },
  reportValidationUnavailable: {
    title: 'The report could not be checked',
    description: 'Check the report date and complete the required fields, then review the form messages.',
  },
  reportIncomplete: {
    title: 'Some report fields need attention',
    description: 'Complete or correct the highlighted fields to check the report and calculate costs.',
  },
  reportCostUnavailable: {
    title: 'Report costs could not be calculated',
    description: 'Review the report messages and correct the flagged inputs.',
  },
  reportMaterialCostsNeeded: {
    title: 'Material variances are unavailable',
    description: 'Complete the report inputs so the actual cost can be calculated.',
  },
  reportConversionCostsNeeded: {
    title: 'Conversion variances are unavailable',
    description: 'Complete the report inputs and review the standard cost to see conversion variances.',
  },
  reportMarginCostNeeded: {
    title: 'Sales margin is unavailable',
    description: 'Complete the report inputs to calculate actual cost before estimating sales margin.',
  },
  reportMarginUnavailable: {
    title: 'Sales margin could not be calculated',
    description: 'Check the sale price and enter an amount above zero.',
  },
  reportNoScrap: {
    title: 'No scrap is recorded',
    description: 'If all production was usable, continue to Downtime.',
  },
  reversalNoScrap: {
    title: 'The original report had no scrap',
    description: 'Use the original report link to check the production record being reversed.',
  },
  guideSearchEmpty: {
    title: 'No glossary terms match your search',
    description: 'Try another term or clear the search to see the full glossary.',
  },
} as const satisfies Record<string, StateCopy>;
