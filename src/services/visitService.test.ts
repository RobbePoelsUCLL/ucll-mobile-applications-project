import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getUser: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: mocks.from,
    auth: { getUser: mocks.getUser },
  },
}));

import { saveVisit } from './visitService';

describe('saveVisit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ upsert: mocks.upsert });
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
    mocks.upsert.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('saves an authenticated user visit idempotently', async () => {
    await expect(saveVisit(42)).resolves.toBeUndefined();

    expect(mocks.from).toHaveBeenCalledWith('visits');
    expect(mocks.upsert).toHaveBeenCalledWith(
      { user_id: 'user-123', location_id: 42 },
      { onConflict: 'user_id,location_id', ignoreDuplicates: true },
    );
  });

  it('rejects when there is no authenticated user', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(saveVisit(42)).rejects.toThrow(
      'An authenticated user is required to save a visit.',
    );
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('surfaces authentication and database errors', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Session lookup failed' },
    });
    await expect(saveVisit(42)).rejects.toThrow('Session lookup failed');

    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });
    mocks.upsert.mockResolvedValue({ error: { message: 'Insert failed' } });
    await expect(saveVisit(42)).rejects.toThrow('Insert failed');
  });

  it('rejects invalid location IDs', async () => {
    await expect(saveVisit(0)).rejects.toThrow(RangeError);
    await expect(saveVisit(1.5)).rejects.toThrow(RangeError);
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
});
