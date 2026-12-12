import { describe, expect, it } from 'vitest';
import { addSecondsNaive } from '../server/photos/naiveLocal.ts';
import { printPhotoWindow, rankPhotosForWindow, suggestSliceForPhoto } from '../server/photos/photoWindow.ts';

describe('printPhotoWindow', () => {
  it('spans 30 minutes before to estimate plus 3 hours after', () => {
    expect(printPhotoWindow('2026-11-27T18:00:00', 3600)).toEqual({ from: '2026-11-27T17:30:00', to: '2026-11-27T22:00:00' });
  });

  it('assumes 2 hours when there is no estimate', () => {
    expect(printPhotoWindow('2026-11-27T18:00:00', null).to).toBe('2026-11-27T23:00:00');
  });

  it('crosses midnight', () => {
    expect(printPhotoWindow('2026-11-27T23:50:00', 0)).toEqual({ from: '2026-11-27T23:20:00', to: '2026-11-28T02:50:00' });
  });

  it('is wall-clock arithmetic across the autumn DST end', () => {
    expect(printPhotoWindow('2026-10-25T00:00:00', 7200).to).toBe('2026-10-25T05:00:00');
    expect(addSecondsNaive('2026-10-25T01:30:00', 3600)).toBe('2026-10-25T02:30:00');
  });

  it('is wall-clock arithmetic across the spring DST start', () => {
    expect(printPhotoWindow('2026-03-29T00:00:00', 7200).to).toBe('2026-03-29T05:00:00');
    expect(addSecondsNaive('2026-03-29T01:30:00', 3600)).toBe('2026-03-29T02:30:00');
  });
});

describe('suggestSliceForPhoto', () => {
  const slices = [
    { id: 1, slicedAt: '2026-11-01T10:00:00' },
    { id: 2, slicedAt: '2026-11-02T10:00:00' },
    { id: 3, slicedAt: '2026-11-03T10:00:00' },
    { id: 4, slicedAt: '2026-11-04T10:00:00' },
    { id: 5, slicedAt: null },
  ];

  it('returns the latest slice before the photo plus two earlier ones', () => {
    expect(suggestSliceForPhoto('2026-11-04T09:00:00', slices).map((s) => s.id)).toEqual([3, 2, 1]);
  });

  it('includes a slice sliced at the same instant', () => {
    expect(suggestSliceForPhoto('2026-11-04T10:00:00', slices).map((s) => s.id)).toEqual([4, 3, 2]);
  });

  it('returns fewer when history is short and nothing before the first', () => {
    expect(suggestSliceForPhoto('2026-11-02T11:00:00', slices).map((s) => s.id)).toEqual([2, 1]);
    expect(suggestSliceForPhoto('2026-10-01T00:00:00', slices)).toEqual([]);
    expect(suggestSliceForPhoto('2026-11-02T11:00:00', [])).toEqual([]);
  });
});

describe('rankPhotosForWindow', () => {
  const asset = (id: string, takenAt: string) => ({ id, takenAt, fileName: `${id}.jpg` });
  const window = { from: '2026-11-27T17:30:00', to: '2026-11-27T22:00:00' };

  it('keeps assets inside the window inclusive, excludes ids, sorts oldest first', () => {
    const result = rankPhotosForWindow(
      [
        asset('late', '2026-11-27T22:00:00'),
        asset('early', '2026-11-27T17:30:00'),
        asset('out', '2026-11-27T22:00:01'),
        asset('linked', '2026-11-27T19:00:00'),
        asset('mid', '2026-11-27T18:48:02'),
      ],
      window,
      ['linked'],
    );
    expect(result.map((a) => a.id)).toEqual(['early', 'mid', 'late']);
  });
});
