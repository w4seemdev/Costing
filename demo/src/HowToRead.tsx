import { pageReadingNotes } from './content/guide';
import { Icon } from './Icon';

export function HowToRead({ page }: { page: keyof typeof pageReadingNotes }) {
  return (
    <details className="page-reading-guide panel screen-only">
      <summary className="guide-disclosure"><Icon name="chevron" /> How to read this page</summary>
      <ul>
        {pageReadingNotes[page].map((note) => <li key={note}>{note}</li>)}
      </ul>
    </details>
  );
}
