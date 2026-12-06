import type { CostSegment } from './dashboardModel';
import { money } from './format';
import { EmptyState } from './ui';

export function CostComposition({ segments }: { segments: readonly CostSegment[] }) {
  if (segments.length === 0) {
    return <EmptyState heading="Cost composition unavailable">Review Standard Costs to see which products have a calculated cost.</EmptyState>;
  }

  return (
    <div className="composition">
      <div className="composition-bar" aria-hidden="true">
        {segments.map(({ id, widthPct }) => (
          <span className={`segment segment-${id}`} key={id} style={{ width: `${widthPct}%` }} />
        ))}
      </div>
      <dl className="composition-legend">
        {segments.map(({ id, label, amount }) => (
          <div key={id}>
            <dt><span className={`segment segment-${id}`} aria-hidden="true" />{label}</dt>
            <dd><bdi>{money(amount)}</bdi></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
