import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWalkingRoute } from './walkingRouteService';

const start = { latitude: 50.85, longitude: 4.35 };
const destination = { latitude: 50.86, longitude: 4.36 };
const routeResponse = {
  paths: [
    {
      distance: 1500,
      time: 1200000,
      points: {
        type: 'LineString',
        coordinates: [
          [4.35, 50.85],
          [4.355, 50.855],
          [4.36, 50.86],
        ],
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('getWalkingRoute', () => {
  it('sends a foot route request and maps GeoJSON coordinates to latitude/longitude', async () => {
    vi.stubEnv('EXPO_PUBLIC_GRAPHHOPPER_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(routeResponse), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getWalkingRoute(start, destination)).resolves.toEqual({
      coordinates: [
        { latitude: 50.85, longitude: 4.35 },
        { latitude: 50.855, longitude: 4.355 },
        { latitude: 50.86, longitude: 4.36 },
      ],
      distanceMeters: 1500,
      durationMilliseconds: 1200000,
    });

    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(requestUrl.searchParams.get('key')).toBe('test-key');
    expect(JSON.parse(String(requestInit.body))).toEqual({
      points: [
        [start.longitude, start.latitude],
        [destination.longitude, destination.latitude],
      ],
      profile: 'foot',
      points_encoded: false,
      instructions: false,
      elevation: false,
    });
  });

  it('fails with setup guidance when the API key is not configured', async () => {
    vi.stubEnv('EXPO_PUBLIC_GRAPHHOPPER_API_KEY', '');

    await expect(getWalkingRoute(start, destination)).rejects.toThrow(
      'GraphHopper API key is missing.',
    );
  });

  it('surfaces provider errors', async () => {
    vi.stubEnv('EXPO_PUBLIC_GRAPHHOPPER_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: 'Point is out of bounds' }), { status: 400 }),
      ),
    );

    await expect(getWalkingRoute(start, destination)).rejects.toThrow('Point is out of bounds');
  });

  it('rejects invalid route geometry', async () => {
    vi.stubEnv('EXPO_PUBLIC_GRAPHHOPPER_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            paths: [
              {
                distance: 10,
                time: 100,
                points: { type: 'LineString', coordinates: [[400, 50], [4, 50]] },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    await expect(getWalkingRoute(start, destination)).rejects.toThrow(
      'GraphHopper returned invalid walking route geometry.',
    );
  });
});
