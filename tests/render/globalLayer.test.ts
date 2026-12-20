import { describe, expect, it } from 'vitest';
import { coolingColor, coolingPixels } from '../../src/render/globalLayer';

describe('cooling colours', () => {
  it('are transparent at no cooling, grow more opaque with cooling, and hold beyond the last stop', () => {
    expect(coolingColor(0)[3]).toBe(0);
    expect(coolingColor(0.5)[3]).toBe(0);
    expect(coolingColor(4)[3]).toBeGreaterThan(coolingColor(2)[3]);
    expect(coolingColor(15)[3]).toBeGreaterThan(coolingColor(5)[3]);
    expect(coolingColor(40)).toEqual(coolingColor(20));
  });

  it('scale the global mean by each cell’s regional factor', () => {
    const px = coolingPixels(new Float32Array([0, 1, 2]), 4);
    expect(px[3]).toBe(0);
    expect(px[7]).toBe(coolingColor(4)[3]);
    expect(px[11]).toBe(coolingColor(8)[3]);
  });
});
