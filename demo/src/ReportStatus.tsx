import type { DailyReport } from '../../src/engine/types';
import { reportSectionId, reportStatusSteps } from './reportPresentation';
import { Stepper } from './uiControls';

export function ReportStatus({ status }: { status: DailyReport['status'] }) {
  return <Stepper label="Report status" id={reportSectionId('status')} steps={reportStatusSteps(status)} />;
}
