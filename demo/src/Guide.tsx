import { useId, useRef, useState, type Ref } from 'react';
import type { Page } from './AppShell';
import { searchGlossary, walkthrough } from './content/guide';
import { states } from './content/states';
import { quantity } from './format';
import { Icon } from './Icon';
import { Button, Card, EmptyState, SearchInput } from './ui';

function Walkthrough({ onNavigate, onGlossary }: { onNavigate: (page: Page) => void; onGlossary: () => void }) {
  return (
    <Card>
      <h2>Walkthrough</h2>
      <ol className="guide-steps">
        {walkthrough.map(({ page, title, description }) => (
          <li key={page}>
            <div className="guide-step">
              <div><h3>{title}</h3><p>{description}</p></div>
              <Button variant="secondary" onClick={page === 'guide' ? onGlossary : () => onNavigate(page)}>
                {page === 'guide' ? 'Go to glossary' : `Open ${title}`}
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Glossary({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const searchId = useId();
  const [query, setQuery] = useState('');
  const entries = searchGlossary(query);

  function clearSearch() {
    setQuery('');
    document.getElementById(searchId)?.focus();
  }

  return (
    <Card aria-labelledby="guide-glossary">
      <h2 id="guide-glossary" ref={headingRef} tabIndex={-1}>Glossary</h2>
      <SearchInput id={searchId} label="Search the glossary" placeholder="Term, definition, or unit" value={query}
        onChange={(event) => setQuery(event.currentTarget.value)} />
      <p className="guide-result-count" role="status">{quantity(entries.length)} matching {entries.length === 1 ? 'term' : 'terms'}</p>
      {entries.length === 0 ? (
        <EmptyState heading={states.guideSearchEmpty.title} action={<Button variant="secondary" onClick={clearSearch}>Clear search</Button>}>
          {states.guideSearchEmpty.description}
        </EmptyState>
      ) : (
        <ul className="glossary-list">
          {entries.map(([key, entry]) => (
            <li key={key}>
              <details className="glossary-term">
                <summary className="guide-disclosure"><Icon name="chevron" /> {entry.label}</summary>
                <div className="glossary-explanation">
                  <p>{entry.definition}</p>
                  <dl><dt>How it is calculated</dt><dd>{entry.calculation}</dd><dt>Unit</dt><dd>{entry.unit}</dd></dl>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Guide({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const glossaryHeading = useRef<HTMLHeadingElement>(null);

  return (
    <div className="screen-stack">
      <Card>
        <h2>About production costing</h2>
        <p>The app compares the expected cost of making a product with its reported production cost. Use it to see what makes up the cost and why it changes.</p>
        <p>Costs are shown in Saudi riyals (SAR). Rates shown per square meter use the area of the finished product.</p>
      </Card>
      <Walkthrough onNavigate={onNavigate} onGlossary={() => glossaryHeading.current?.focus()} />
      <Glossary headingRef={glossaryHeading} />
      <Card aria-labelledby="guide-scope">
        <h2 id="guide-scope">What this demo does not include</h2>
        <ul className="guide-scope"><li>Login or user accounts</li><li>A database or saved records</li><li>An Oracle integration</li></ul>
        <p>The Daily Report uses invented sample data.</p>
      </Card>
    </div>
  );
}
