import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { signOut: mocks.signOut },
  },
}));

import { useAuthStore } from './useAuthStore';

describe('useAuthStore logout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: { id: 'user-123', email: 'user@example.com' },
      isAuthenticated: true,
      isLoading: false,
    });
  });

  it('clears the user after a successful logout', async () => {
    mocks.signOut.mockResolvedValue({ error: null });

    await useAuthStore.getState().logout();

    expect(useAuthStore.getState()).toMatchObject({
      user: null,
      isAuthenticated: false,
    });
  });

  it('surfaces logout errors and preserves the authenticated state', async () => {
    mocks.signOut.mockResolvedValue({ error: { message: 'Network unavailable' } });

    await expect(useAuthStore.getState().logout()).rejects.toThrow('Network unavailable');
    expect(useAuthStore.getState()).toMatchObject({
      user: { id: 'user-123', email: 'user@example.com' },
      isAuthenticated: true,
    });
  });
});
