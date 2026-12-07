import { glossary } from './glossary';

export const pageReadingNotes = {
  dashboard: [
    'Check how many products have a calculated standard cost and read the simple average.',
    'Use a product name or ranking bar to open its Product Card.',
    'Switch a chart to a table to read the same figures as rows.',
    'Read the sample day separately. It uses an invented daily report.',
  ],
  standard: [
    'Search by product name or code and select a column heading to change the order.',
    'Compare expected costs per square meter across products.',
    'Use Link overhead to production to spread recorded shift expenses over expected output.',
    'Open a product to read its recipe and cost breakdown.',
  ],
  product: [
    'Compare the standard cost, suggested price, and standard margin.',
    'Use materials with waste when adding the amounts in the cost breakdown.',
    'Read the recipe by layer. Each yield is the area produced by a mix.',
    'Use Print to print the selected product’s card.',
  ],
  daily: [
    'Enter plates produced, materials used, scrap, and downtime.',
    'Use the validation links to find fields that need attention.',
    'Compare actual and standard costs. A positive variance means actual is above standard (unfavorable).',
    'Approve a submitted report and use a reversal entry to offset an approved report.',
    'Use Reset example to restore the invented report.',
  ],
  guide: [
    'Follow the walkthrough in order or jump to a screen.',
    'Search the glossary by a word from a label, definition, unit, or calculation.',
    'Open a term to see how its figure is worked out and what unit it uses.',
  ],
} as const;

type GuidePage = keyof typeof pageReadingNotes;

export const walkthrough = [
  {
    page: 'dashboard', title: 'Dashboard',
    description: 'Start with the product count, average standard cost, and cost ranking. Read the sample day to see how reported results compare with the standard.',
  },
  {
    page: 'standard', title: 'Standard Costs',
    description: 'Find a product by name or code and sort costs to compare products. Select a product to open its card.',
  },
  {
    page: 'product', title: 'Product Card',
    description: 'See where the standard cost comes from. Check the recipe by layer, then review the suggested price and standard margin.',
  },
  {
    page: 'daily', title: 'Daily Report',
    description: 'Edit the invented report and review the validation and cost differences. Try submitting, approving, and reversing the report.',
  },
  {
    page: 'guide', title: 'Guide',
    description: 'Look up any unfamiliar term. Each glossary entry explains the figure, how it is worked out, and its unit.',
  },
] as const satisfies readonly { page: GuidePage; title: string; description: string }[];

const terms = Object.entries(glossary).sort(([, a], [, b]) => a.label.localeCompare(b.label, 'en-US'));

export function searchGlossary(query: string) {
  const search = query.trim().toLocaleLowerCase('en-US');
  return terms.filter(([, { label, definition, calculation, unit }]) =>
    [label, definition, calculation, unit].some((text) => text.toLocaleLowerCase('en-US').includes(search)));
}
