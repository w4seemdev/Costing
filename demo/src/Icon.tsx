const paths = {
  brand: 'm3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5',
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  standard: 'M3 4h18v16H3z M3 9h18M9 9v11m6-11v11M3 14h18',
  product: 'm12 3 9 5v8l-9 5-9-5V8l9-5Zm-9 5 9 5 9-5m-9 5v8',
  daily: 'M9 4H6a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-3M9 3h6v4H9z M8 11h8m-8 4h8',
  back: 'm12 5-7 7 7 7M5 12h14',
  forward: 'm12 5 7 7-7 7m7-7H5',
  print: 'M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z M17 11.5h1',
  search: 'M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  sort: 'm8 9 4-4 4 4m-8 6 4 4 4-4',
  sortUp: 'm6 14 6-6 6 6',
  sortDown: 'm6 10 6 6 6-6',
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
