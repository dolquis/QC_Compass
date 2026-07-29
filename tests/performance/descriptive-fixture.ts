export const PERFORMANCE_ROW_COUNT = 50_000;

function mulberry32(seed: number): () => number {
  let state = seed;

  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function createPerformanceValues(): number[] {
  const random = mulberry32(687);
  return Array.from(
    { length: PERFORMANCE_ROW_COUNT },
    (_, index) => random() * 100 + (index % 37) / 100,
  );
}
