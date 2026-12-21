import type { Coordinates } from '../domain/locationSelection';
import type { WalkingRoute } from '../types';

interface GraphHopperPath {
  distance?: unknown;
  time?: unknown;
  points?: {
    type?: unknown;
    coordinates?: unknown;
  };
}

interface GraphHopperResponse {
  paths?: unknown;
  message?: unknown;
}

function isCoordinates(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'number' &&
    Number.isFinite(value[0]) &&
    value[0] >= -180 &&
    value[0] <= 180 &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[1]) &&
    value[1] >= -90 &&
    value[1] <= 90
  );
}

function getRouteFromResponse(body: GraphHopperResponse): WalkingRoute {
  if (!Array.isArray(body.paths) || body.paths.length === 0) {
    throw new Error(
      typeof body.message === 'string' ? body.message : 'GraphHopper returned no walking route.',
    );
  }

  const path = body.paths[0] as GraphHopperPath;
  const rawCoordinates = path.points?.coordinates;

  if (
    path.points?.type !== 'LineString' ||
    !Array.isArray(rawCoordinates) ||
    rawCoordinates.length < 2 ||
    !rawCoordinates.every(isCoordinates)
  ) {
    throw new Error('GraphHopper returned invalid walking route geometry.');
  }

  if (
    typeof path.distance !== 'number' ||
    !Number.isFinite(path.distance) ||
    path.distance < 0 ||
    typeof path.time !== 'number' ||
    !Number.isFinite(path.time) ||
    path.time < 0
  ) {
    throw new Error('GraphHopper returned invalid walking route metrics.');
  }

  return {
    coordinates: rawCoordinates.map(([longitude, latitude]) => ({ latitude, longitude })),
    distanceMeters: path.distance,
    durationMilliseconds: path.time,
  };
}

function getErrorMessage(body: unknown): string | null {
  if (
    typeof body === 'object' &&
    body !== null &&
    'message' in body &&
    typeof body.message === 'string'
  ) {
    return body.message;
  }

  return null;
}

export async function getWalkingRoute(
  start: Coordinates,
  destination: Coordinates,
  signal?: AbortSignal,
): Promise<WalkingRoute> {
  const apiKey = process.env.EXPO_PUBLIC_GRAPHHOPPER_API_KEY;
  if (!apiKey) {
    throw new Error('GraphHopper API key is missing. Set EXPO_PUBLIC_GRAPHHOPPER_API_KEY in .env.');
  }

  const url = new URL('https://graphhopper.com/api/1/route');
  url.searchParams.set('key', apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        points: [
          [start.longitude, start.latitude],
          [destination.longitude, destination.latitude],
        ],
        profile: 'foot',
        points_encoded: false,
        instructions: false,
        elevation: false,
      }),
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    const reason = error instanceof Error ? ` ${error.message}` : '';
    throw new Error(`Could not connect to GraphHopper to generate a walking route.${reason}`);
  }

  const body: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      getErrorMessage(body) ??
        `GraphHopper route request failed with status ${response.status}.`,
    );
  }

  if (typeof body !== 'object' || body === null) {
    throw new Error('GraphHopper returned an invalid response.');
  }

  return getRouteFromResponse(body as GraphHopperResponse);
}
