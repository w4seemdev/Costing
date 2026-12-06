import type { CostSegment } from './dashboardModel';
import { states } from './content/states';
import { money, percent } from './format';
import { EmptyState } from './ui';

function CompositionLegend({ segments }: { segments: readonly CostSegment[] }) {
  return (
    <dl className="composition-legend">
      {segments.map(({ id, label, amount, share }) => {
        const cost = money(amount);
        const formattedShare = percent(share);
        return (
          <div key={id}>
            <dt>
              <span className={`segment segment-${id} chart-mark composition-swatch`} tabIndex={0} role="img"
                aria-label={`${label}, ${cost} SAR per square meter, ${formattedShare} of total cost`} />
              {label}
            </dt>
            <dd><bdi>{cost}</bdi></dd>
            <dd className="chart-mark-detail" aria-hidden="true">
              <bdi>{cost}</bdi> SAR/m² · <bdi>{formattedShare}</bdi> of total cost
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function CostComposition({ segments, standalone = true }: { segments: readonly CostSegment[]; standalone?: boolean }) {
  if (segments.length === 0) {
    return <EmptyState heading={states.compositionEmpty.title}>{states.compositionEmpty.description}</EmptyState>;
  }

  const slices = segments.filter(({ share }) => share.gt(0));
  return (
    <div className="composition">
      {slices.length > 0 ? (
        <div className="composition-bar" role={standalone ? 'img' : undefined} aria-hidden={!standalone || undefined}
          aria-label={standalone ? 'Stacked bar showing each component’s share of standard cost' : undefined}>
          {slices.map(({ id, share }) => (
            <span className={`segment segment-${id}`} key={id} style={{ inlineSize: `${share.times(100).toFixed()}%` }} />
          ))}
        </div>
      ) : <EmptyState heading={states.compositionZero.title}>{states.compositionZero.description}</EmptyState>}
      <CompositionLegend segments={segments} />
    </div>
  );
}
