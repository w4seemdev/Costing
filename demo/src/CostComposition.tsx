import type { CostSegment } from './dashboardModel';
import { money } from './format';

export function CostComposition({ segments }: { segments: readonly CostSegment[] }) {
  if (segments.length === 0) return <p className="empty-state">Cost composition is unavailable.</p>;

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
