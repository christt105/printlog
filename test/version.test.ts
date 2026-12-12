import { describe, expect, it } from 'vitest';
import { REPO_URL, versionUrl } from '../shared/version.ts';

describe('versionUrl', () => {
  it('links releases and preview images', () => {
    expect(versionUrl('v0.3.0')).toBe(`${REPO_URL}/releases/tag/v0.3.0`);
    expect(versionUrl('pr-6')).toBe(`${REPO_URL}/pull/6`);
    expect(versionUrl('dev')).toBeNull();
  });
});
