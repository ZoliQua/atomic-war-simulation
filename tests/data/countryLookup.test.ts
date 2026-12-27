import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';
import { buildCountryIndex, countryAt } from '../../src/data/countryLookup';

const square = (w: number, s: number, e: number, n: number) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]];
const fc: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // A country with a hole (an enclave) and the enclave itself.
    { type: 'Feature', properties: { iso: 'AAA' }, geometry: { type: 'Polygon', coordinates: [...square(0, 0, 10, 10), square(4, 4, 6, 6)[0]!] } },
    { type: 'Feature', properties: { iso: 'BBB' }, geometry: { type: 'Polygon', coordinates: square(4, 4, 6, 6) } },
    { type: 'Feature', properties: { iso: 'CCC' }, geometry: { type: 'MultiPolygon', coordinates: [square(20, 0, 21, 1), square(30, 0, 31, 1)] } },
  ],
};
const idx = buildCountryIndex(fc);

describe('countryAt', () => {
  it('finds the polygon containing a point, with holes and multipolygons', () => {
    expect(countryAt(idx, [1, 1])).toBe('AAA');
    expect(countryAt(idx, [5, 5])).toBe('BBB');
    expect(countryAt(idx, [30.5, 0.5])).toBe('CCC');
  });

  it('snaps a point just off a coast to the nearest country, and leaves the open sea null', () => {
    expect(countryAt(idx, [10.1, 5])).toBe('AAA'); // ~11 km east of the edge, far from any vertex
    expect(countryAt(idx, [15, 5])).toBeNull();
  });
});
