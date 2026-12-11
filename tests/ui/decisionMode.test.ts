// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { finalOrNull } from '../../src/ui/decision/decisionMode';

afterEach(() => vi.restoreAllMocks());

describe('finalOrNull (end-of-run figures for the review)', () => {
  it('passes a result through', async () => {
    await expect(finalOrNull(Promise.resolve(42))).resolves.toBe(42);
  });
  it('turns a failed computation into null and logs the cause, so the review still opens', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cause = new Error('worker crashed');
    await expect(finalOrNull(Promise.reject(cause))).resolves.toBeNull();
    expect(err).toHaveBeenCalledWith(cause);
  });
});
