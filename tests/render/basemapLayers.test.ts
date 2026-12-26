import { describe, expect, it } from 'vitest';
import type { FeatureCollection } from 'geojson';
import fixture from '../fixtures/cities.json';
import type { Basemap, City } from '../../src/data/basemap';
import {
  BASEMAP_COLORS,
  basemapLodKey,
  basemapVisibility,
  buildBasemapLayers,
  declutterLabels,
  labelCharacterSet,
  type BasemapOptions,
} from '../../src/render/basemapLayers';

const cities = fixture as City[];
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
const basemap: Basemap = {
  land50: empty,
  land10: empty,
  countries50: empty,
  countries10: empty,
  coast: empty,
  lakes: empty,
  rivers: empty,
  urban: empty,
  roads: empty,
  detail: true,
};

const opts: BasemapOptions = { zoom: 2, locale: 'en', showLabels: true, showDensity: false };

function byId(zoom: number, extra: Partial<BasemapOptions> = {}) {
  const layers = buildBasemapLayers(basemap, cities, { ...opts, zoom, ...extra });
  return new Map(layers.map((l) => [l.id, l]));
}

describe('basemapVisibility', () => {
  it('world zoom: 50m only, no rivers/urban/roads', () => {
    expect(basemapVisibility(2)).toEqual({ detail10: false, rivers: false, urban: false, roads: false });
  });
  it('thresholds: 10m + rivers at 4, urban at 5, roads at 6', () => {
    expect(basemapVisibility(3.99).detail10).toBe(false);
    expect(basemapVisibility(4)).toEqual({ detail10: true, rivers: true, urban: false, roads: false });
    expect(basemapVisibility(5)).toEqual({ detail10: true, rivers: true, urban: true, roads: false });
    expect(basemapVisibility(6)).toEqual({ detail10: true, rivers: true, urban: true, roads: true });
  });
});

describe('basemap before the detail data arrives', () => {
  it('keeps the 1:50m layers at every zoom and changes the LOD key when the detail arrives', () => {
    expect(basemapVisibility(7, false)).toEqual({ detail10: false, rivers: false, urban: false, roads: false });
    expect(basemapLodKey(7, false)).not.toBe(basemapLodKey(7, true));
    const layers = new Map(buildBasemapLayers({ ...basemap, detail: false }, cities, { ...opts, zoom: 7 }).map((l) => [l.id, l]));
    expect(layers.get('land-50')!.props.visible).toBe(true);
    expect(layers.get('land-10')!.props.visible).toBe(false);
  });
});

describe('basemapLodKey', () => {
  it('is stable within an integer zoom and changes across zoom levels', () => {
    expect(basemapLodKey(2.1)).toBe(basemapLodKey(2.9));
    expect(basemapLodKey(2.9)).not.toBe(basemapLodKey(3)); // label placement step
    expect(basemapLodKey(3.9)).not.toBe(basemapLodKey(4)); // 10m + rivers
    expect(basemapLodKey(5.9)).not.toBe(basemapLodKey(6)); // roads
  });
});

describe('declutterLabels', () => {
  const at = (en: string, lng: number, lat: number, pop: number): City => ({
    n: { en, de: en, hu: en },
    lng,
    lat,
    pop,
    rank: 1,
  });
  it('drops the smaller of two overlapping labels', () => {
    const r = declutterLabels([at('Small', 19.1, 47.5, 1e5), at('Big', 19.0, 47.5, 1e6)], 4, 'en');
    expect(r.map((c) => c.n.en)).toEqual(['Big']);
  });
  it('keeps both when they no longer overlap at a higher zoom', () => {
    const r = declutterLabels([at('Small', 19.1, 47.5, 1e5), at('Big', 19.0, 47.5, 1e6)], 9, 'en');
    expect(r.map((c) => c.n.en)).toEqual(['Big', 'Small']);
  });
  it('keeps distant labels', () => {
    expect(declutterLabels([at('A', 0, 0, 1e5), at('B', 90, 0, 1e5)], 2, 'en')).toHaveLength(2);
  });
});

describe('labelCharacterSet', () => {
  it('covers ASCII, German and Hungarian letters plus every character in city names', () => {
    const set = labelCharacterSet([
      ...cities,
      { n: { en: 'Đà Nẵng', de: 'Đà Nẵng', hu: 'Đà Nẵng' }, lng: 0, lat: 0, pop: 1, rank: 1 },
    ]);
    for (const ch of 'AZaz09 -.ÄÖÜäöüßŐőŰűÁáÉéÍíÓóÚúĐẵ') expect(set.has(ch), ch).toBe(true);
  });
});

describe('buildBasemapLayers', () => {
  it('returns stable ids in draw order with zoom-dependent visibility', () => {
    const world = byId(2);
    const city = byId(8);
    expect([...world.keys()]).toEqual([...city.keys()]);
    expect([...world.keys()]).toEqual([
      'ocean',
      'graticule',
      'land-50',
      'land-10',
      'urban',
      'lakes',
      'rivers',
      'roads',
      'borders-50',
      'borders-10',
      'coast-glow',
      'coast',
      'city-halo',
      'city-dots',
      'city-labels',
    ]);
    expect(world.get('land-50')!.props.visible).toBe(true);
    expect(world.get('land-10')!.props.visible).toBe(false);
    expect(world.get('roads')!.props.visible).toBe(false);
    expect(city.get('land-50')!.props.visible).toBe(false);
    expect(city.get('land-10')!.props.visible).toBe(true);
    expect(city.get('borders-10')!.props.visible).toBe(true);
    expect(city.get('urban')!.props.visible).toBe(true);
    expect(city.get('roads')!.props.visible).toBe(true);
  });

  it('starts with an opaque ocean so additive sim layers never land on a translucent canvas pixel', () => {
    const ocean = byId(2).get('ocean')!;
    expect((ocean.props as unknown as { getFillColor: number[] }).getFillColor).toEqual(BASEMAP_COLORS.ocean);
    expect(BASEMAP_COLORS.ocean[3]).toBe(255);
  });

  it('adds the density layer only when enabled', () => {
    expect(byId(2).has('density')).toBe(false);
    const d = byId(2, { showDensity: true }).get('density');
    expect(d).toBeDefined();
    expect(d!.props).toMatchObject({ bounds: [-180, -90, 180, 90] });
  });

  it('adds bloc tint layers only when a bloc map is given', () => {
    expect(byId(2).has('tint-50')).toBe(false);
    const m = byId(2, { bloc: { HUN: [255, 0, 0] } });
    expect(m.has('tint-50')).toBe(true);
    expect(m.has('tint-10')).toBe(true);
  });

  it('hides labels when showLabels is false and localizes label text', () => {
    expect(byId(8, { showLabels: false }).get('city-labels')!.props.visible).toBe(false);
    const labels = byId(8, { locale: 'hu' }).get('city-labels')!;
    const getText = (labels.props as unknown as { getText: (c: City) => string }).getText;
    expect(getText(cities[2]!)).toBe('Bécs');
    expect(byId(2).get('city-labels')!.props.data).toHaveLength(1); // only Tokyo at world zoom
  });
});
