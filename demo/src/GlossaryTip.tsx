import type { ReactNode } from 'react';
import { glossary, type GlossaryKey } from './content/glossary';
import { InfoTip } from './uiControls';

export function GlossaryTip({ term }: { term: GlossaryKey }) {
  const { label, definition, calculation, unit } = glossary[term];
  return (
    <InfoTip label={label}>
      <strong>{label}</strong>
      <span>{definition}</span>
      <span>{calculation}</span>
      <span className="glossary-unit">Unit · {unit}</span>
    </InfoTip>
  );
}

export function TermLabel({ term, children }: { term: GlossaryKey; children?: ReactNode }) {
  return <span className="term-label"><span>{children ?? glossary[term].label}</span><GlossaryTip term={term} /></span>;
}

export function TermHeading({ term, children }: { term: GlossaryKey; children: ReactNode }) {
  return <div className="term-label"><h2>{children}</h2><GlossaryTip term={term} /></div>;
}
