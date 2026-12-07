import type { Page } from './AppShell';
import { walkthrough } from './content/guide';
import { Button } from './ui';

interface StepProps {
  onNavigate: (page: Page) => void;
}

function open(onNavigate: (page: Page) => void, page: Page) {
  onNavigate(page);
  window.scrollTo({ top: 0 });
}

/* The five screens are the demo script: the same order as the Guide walkthrough. */
export function StartHere({ onNavigate }: StepProps) {
  return (
    <section className="panel start-here screen-only" aria-labelledby="start-here-title">
      <div>
        <h2 id="start-here-title">Start here</h2>
        <p>Go through the five screens in order. Each screen ends with a Next button.</p>
      </div>
      <ol className="start-steps">
        {walkthrough.map((step, index) => (
          <li key={step.page}>
            <button type="button" className="start-step" onClick={() => open(onNavigate, step.page)}>
              <span className="start-step-number" aria-hidden="true">{index + 1}</span>
              {step.title}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function StepNav({ page, onNavigate }: StepProps & { page: Page }) {
  const index = walkthrough.findIndex((step) => step.page === page);
  if (index < 0) return null;
  const previous = walkthrough[index - 1];
  const next = walkthrough[index + 1];
  return (
    <nav className="step-nav screen-only" aria-label="Demo steps">
      <p className="step-nav-count">Step {index + 1} of {walkthrough.length}</p>
      <div className="step-nav-actions">
        {previous && <Button variant="secondary" onClick={() => open(onNavigate, previous.page)}>Back: {previous.title}</Button>}
        {next
          ? <Button onClick={() => open(onNavigate, next.page)}>Next: {next.title}</Button>
          : <Button onClick={() => open(onNavigate, 'dashboard')}>Start again</Button>}
      </div>
    </nav>
  );
}
