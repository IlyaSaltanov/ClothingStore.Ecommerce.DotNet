const FRICTION_TIME = 86;
const COAST_DURATION = 340;

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function sampleDragSpeed(previous: number, distance: number, elapsed: number) {
  const current = distance / Math.max(8, elapsed);
  return current * previous <= 0 ? current : .7 * current + .3 * previous;
}

export function releaseDistance(speed: number, idleTime: number, limit: number) {
  const releasedSpeed = speed * Math.exp(-Math.max(0, idleTime) / 45);
  return clamp(releasedSpeed * FRICTION_TIME, -limit, limit);
}

export function coastProgress(elapsed: number) {
  const time = clamp(elapsed, 0, COAST_DURATION);
  return -Math.expm1(-time / FRICTION_TIME) / -Math.expm1(-COAST_DURATION / FRICTION_TIME);
}
