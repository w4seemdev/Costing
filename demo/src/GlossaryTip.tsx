import type { ReactNode } from 'react';
import { glossary, type GlossaryKey } from './content/glossary';

export function TermLabel({ term, children }: { term: GlossaryKey; children?: ReactNode }) {
  return <>{children ?? glossary[term].label}</>;
}

export function TermHeading({ children }: { term: GlossaryKey; children: ReactNode }) {
  return <h2>{children}</h2>;
}
