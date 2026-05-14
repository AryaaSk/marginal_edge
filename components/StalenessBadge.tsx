/**
 * Quiet text badge surfacing whether a cached artifact is in sync with its
 * inputs. Three states only.
 */
export function StalenessBadge({
  state,
}: {
  state: 'fresh' | 'stale' | 'never-run';
}) {
  if (state === 'fresh') return <span className="pill pill-positive">fresh</span>;
  if (state === 'stale') return <span className="pill pill-warning">stale</span>;
  return <span className="pill">not run</span>;
}
