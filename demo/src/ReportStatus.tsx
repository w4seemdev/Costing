import type { DailyReport } from '../../src/engine/types';
import { reportSectionId, reportStatusSteps } from './reportPresentation';

const stepState = { complete: 'Complete', current: 'Current', upcoming: 'Upcoming' } as const;

export function ReportStatus({ status }: { status: DailyReport['status'] }) {
  return (
    <ol className="report-status" aria-label="Report status" id={reportSectionId('status')} tabIndex={-1}>
      {reportStatusSteps(status).map(({ label, state }) => (
        <li className={`report-step${state === 'complete' ? ' is-complete' : ''}`} key={label}
          aria-current={state === 'current' ? 'step' : undefined}>
          <span>{label}</span>
          <span className="report-step-state">{stepState[state]}</span>
        </li>
      ))}
    </ol>
  );
}
