const EDGE_SIZE = 64;
const MAX_STEP = 16;

export function edgeScrollDelta(position: number, start: number, end: number): number {
  const edge = Math.min(EDGE_SIZE, (end - start) / 2);
  if (position < start + edge) {
    return -Math.min(MAX_STEP, Math.ceil((start + edge - position) / 4));
  }
  if (position > end - edge) {
    return Math.min(MAX_STEP, Math.ceil((position - end + edge) / 4));
  }
  return 0;
}
