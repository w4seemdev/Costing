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

/* The five screens are the demo script: the same order as the Guide walkthrough.
   The card sits on the Dashboard, so the Dashboard step is shown as the current one, not a button. */
export function StartHere({ onNavigate }: StepProps) {
  return (
    <section className="panel start-here screen-only" aria-labelledby="start-here-title">
      <div>
        <h2 id="start-here-title">Start here</h2>
        <p>Go through the five screens in order. The buttons at the end of each screen take you to the next one.</p>
      </div>
      <ol className="start-steps">
        {walkthrough.map((step, index) => {
          const number = <span className="start-step-number" aria-hidden="true">{index + 1}</span>;
          return (
            <li key={step.page}>
              {step.page === 'dashboard'
                ? <span className="start-step" aria-current="step">{number}{step.title}<span className="start-step-here">(you are here)</span></span>
                : <button type="button" className="start-step" onClick={() => open(onNavigate, step.page)}>{number}{step.title}</button>}
            </li>
          );
        })}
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
