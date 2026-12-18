// Timeline positions are measured in chapters. Each cue has its own fade
// window, so the same motion can be scrubbed in either direction.
export const chapterMs = 1440;
const cues = {
  title: [0.38, 0.87],
  copy: [0.47, 0.93],
  detail: [0.54, 0.98],
  action: [0.62, 1],
} as const;
export type Cue = keyof typeof cues;

export function ease(x: number) {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

export function reveal(cue: Cue, weight: number) {
  const [start, end] = cues[cue];
  return ease((weight - start) / (end - start));
}

export function weights(position: number) {
  return [0, 1, 2].map((i) => Math.max(0, 1 - Math.abs(position - i)));
}

// Follow native wheel/touch scrolling up to a shared speed limit. Mixing
// chapter weights lets a direct 1 → 3 jump bypass the example in the middle.
export function advance(current: number[], target: number[], elapsed: number) {
  const distance = Math.max(
    ...current.map((weight, i) => Math.abs(target[i] - weight)),
  );
  const step = elapsed / chapterMs;
  if (distance <= step) return target;
  return current.map(
    (weight, i) => weight + (target[i] - weight) * (step / distance),
  );
}
