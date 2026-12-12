import { describe, expect, it } from 'vitest';
import { newPrintState } from '../web/src/forms/newPrintState.ts';
import { parseRoute, tabOf } from '../web/src/router.ts';

describe('print form routes', () => {
  it('parses the register, edit, from-photo and 3D routes', () => {
    expect(parseRoute('#/impresion/nueva?slice=3&series=2')).toEqual({ name: 'printNew', query: 'slice=3&series=2' });
    expect(parseRoute('#/impresion/nueva')).toEqual({ name: 'printNew', query: '' });
    expect(parseRoute('#/impresion/desde-foto')).toEqual({ name: 'printFromPhoto' });
    expect(parseRoute('#/impresion/7/editar')).toEqual({ name: 'printEdit', id: 7 });
    expect(parseRoute('#/laminado/4/3d')).toEqual({ name: 'sliceViewer', id: 4 });
    expect(parseRoute('#/modelo/5/archivo/9')).toEqual({ name: 'modelFile', modelId: 5, fileId: 9 });
    expect(parseRoute('#/modelo/5/archivo/x')).toEqual({ name: 'notFound' });
    expect(tabOf(parseRoute('#/impresion/desde-foto'))).toBe('diary');
    expect(tabOf(parseRoute('#/modelo/5/archivo/9'))).toBe('models');
  });
});

describe('newPrintState', () => {
  it('reads the slice, series, photo and start time from the query', () => {
    const state = newPrintState('slice=3&series=2&photo=a9676bdd-2519-430d-aca2-52e594cb6e81&startedAt=2026-11-27T18:17:00');
    expect(state).toMatchObject({
      sliceId: 3,
      seriesId: 2,
      startedAt: '2026-11-27T18:17:00',
      result: 'ok',
      photos: [{ id: 'a9676bdd-2519-430d-aca2-52e594cb6e81', takenAt: null }],
    });
  });

  it('ignores invalid values and starts now', () => {
    const state = newPrintState('slice=abc&series=0&photo=../x&startedAt=ayer');
    expect(state).toMatchObject({ sliceId: null, seriesId: null, photos: [] });
    expect(state.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/);
  });
});
