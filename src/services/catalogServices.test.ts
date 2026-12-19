import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: mocks.from,
    auth: { getUser: mocks.getUser },
  },
}));

import { getLocationsWithThemes } from './locationService';
import { getThemes } from './themeService';
import { getVisitedLocationIds } from './visitService';

function createQueryBuilder(result: { data: unknown; error: { message: string } | null }) {
  const builder = {
    select: vi.fn(),
    order: vi.fn(),
    eq: vi.fn(),
  };
  builder.select.mockReturnValue(builder);
  builder.order.mockResolvedValue(result);
  builder.eq.mockResolvedValue(result);
  return builder;
}

describe('catalog services', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads themes ordered by name', async () => {
    const themes = [{ id: 2, name: 'History', description: null }];
    const query = createQueryBuilder({ data: themes, error: null });
    mocks.from.mockReturnValue(query);

    await expect(getThemes()).resolves.toEqual(themes);
    expect(mocks.from).toHaveBeenCalledWith('themes');
    expect(query.select).toHaveBeenCalledWith('id, name, description');
    expect(query.order).toHaveBeenCalledWith('name');
  });

  it('loads locations with their related themes', async () => {
    const locations = [
      {
        id: 5,
        name: 'Old Town',
        description: 'Historic center',
        latitude: 50.85,
        longitude: 4.35,
        themes: [{ id: 2, name: 'History', description: null }],
      },
    ];
    const query = createQueryBuilder({ data: locations, error: null });
    mocks.from.mockReturnValue(query);

    await expect(getLocationsWithThemes()).resolves.toEqual(locations);
    expect(mocks.from).toHaveBeenCalledWith('locations');
    expect(query.select).toHaveBeenCalledWith(
      'id, name, description, latitude, longitude, themes(id, name, description)',
    );
    expect(query.order).toHaveBeenCalledWith('name');
  });

  it('maps numeric coordinate strings returned by Supabase', async () => {
    const locations = [
      {
        id: 5,
        name: 'Old Town',
        description: 'Historic center',
        latitude: '50.8503',
        longitude: '4.3517',
        themes: [],
      },
    ];
    const query = createQueryBuilder({ data: locations, error: null });
    mocks.from.mockReturnValue(query);

    await expect(getLocationsWithThemes()).resolves.toEqual([
      {
        ...locations[0],
        latitude: 50.8503,
        longitude: 4.3517,
      },
    ]);
  });

  it('loads visit IDs for the authenticated user only', async () => {
    const query = createQueryBuilder({
      data: [{ location_id: 4 }, { location_id: 9 }],
      error: null,
    });
    mocks.from.mockReturnValue(query);
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null });

    await expect(getVisitedLocationIds()).resolves.toEqual([4, 9]);
    expect(mocks.from).toHaveBeenCalledWith('visits');
    expect(query.select).toHaveBeenCalledWith('location_id');
    expect(query.eq).toHaveBeenCalledWith('user_id', 'user-123');
  });

  it('surfaces Supabase query errors', async () => {
    const query = createQueryBuilder({
      data: null,
      error: { message: 'Database unavailable' },
    });
    mocks.from.mockReturnValue(query);

    await expect(getThemes()).rejects.toThrow('Database unavailable');
  });

  it('requires an authenticated user to load visit IDs', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(getVisitedLocationIds()).rejects.toThrow(
      'An authenticated user is required to load visit history.',
    );
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
