import { beforeEach, describe, expect, it } from 'vitest';
import type { Location, RouteCheckpoint } from '../types';
import { useRouteStore } from './useRouteStore';

const destination: Location = {
  id: 17,
  name: 'Hidden destination',
  description: 'Secret description',
  latitude: 50.85,
  longitude: 4.35,
  themes: [],
};

const startingPoint = { latitude: 50.8, longitude: 4.3 };
const walkingRoute = {
  coordinates: [startingPoint, { latitude: 50.85, longitude: 4.35 }],
  distanceMeters: 10000,
  durationMilliseconds: 7200000,
};
const checkpoints: RouteCheckpoint[] = [
  { coordinate: startingPoint, distanceFromStartMeters: 300 },
  { coordinate: { latitude: 50.81, longitude: 4.31 }, distanceFromStartMeters: 600 },
];

describe('useRouteStore', () => {
  beforeEach(() => {
    useRouteStore.getState().stopRoute();
  });

  it('keeps the selected destination in route state without exposing it through status', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);

    expect(useRouteStore.getState()).toMatchObject({
      status: 'ready',
      destination,
      startingPoint,
    });
  });

  it('starts route preparation for a selected destination', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);

    useRouteStore.getState().beginRoutePreparation();

    expect(useRouteStore.getState().status).toBe('preparing');
  });

  it('starts a prepared walking route without removing its private destination state', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();

    useRouteStore.getState().startRoute(walkingRoute, checkpoints);

    expect(useRouteStore.getState()).toMatchObject({
      status: 'active',
      destination,
      startingPoint,
      walkingRoute,
      checkpoints,
      currentCheckpointIndex: 0,
    });
  });

  it('does not start a route when no destination has been prepared', () => {
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);

    expect(useRouteStore.getState().status).toBe('idle');
  });

  it('returns to the ready state if route preparation fails', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();

    useRouteStore.getState().routePreparationFailed();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'ready',
      destination,
      walkingRoute: null,
    });
  });

  it('advances to the next checkpoint without changing the route destination', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);

    useRouteStore.getState().advanceCheckpoint();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'active',
      destination,
      currentCheckpointIndex: 1,
    });
  });

  it('replaces the remaining route after a successful reroute without revealing the destination', () => {
    const reroutedStartingPoint = { latitude: 50.82, longitude: 4.32 };
    const reroutedDestination = { latitude: 50.85, longitude: 4.35 };
    const reroutedRoute = {
      coordinates: [reroutedStartingPoint, reroutedDestination],
      distanceMeters: 8000,
      durationMilliseconds: 3600000,
    };
    const reroutedCheckpoints: RouteCheckpoint[] = [
      { coordinate: { latitude: 50.83, longitude: 4.33 }, distanceFromStartMeters: 300 },
      { coordinate: reroutedDestination, distanceFromStartMeters: 8000 },
    ];

    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);
    useRouteStore.getState().advanceCheckpoint();
    useRouteStore.getState().beginReroute();

    useRouteStore.getState().completeReroute(reroutedRoute, reroutedCheckpoints);

    expect(useRouteStore.getState()).toMatchObject({
      status: 'active',
      destination,
      walkingRoute: reroutedRoute,
      checkpoints: reroutedCheckpoints,
      currentCheckpointIndex: 0,
      isRerouting: false,
    });
  });

  it('allows only one reroute and preserves the active route on failure', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);

    expect(useRouteStore.getState().beginReroute()).toBe(true);
    expect(useRouteStore.getState().beginReroute()).toBe(false);
    useRouteStore.getState().failReroute();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'active',
      walkingRoute,
      checkpoints,
      isRerouting: false,
    });
  });

  it('ignores a reroute result after the route has been stopped', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);
    useRouteStore.getState().beginReroute();
    useRouteStore.getState().stopRoute();

    useRouteStore.getState().completeReroute(walkingRoute, checkpoints);

    expect(useRouteStore.getState()).toMatchObject({
      status: 'idle',
      destination: null,
      isRerouting: false,
    });
  });

  it('marks the route arrived after the final checkpoint', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);
    useRouteStore.getState().advanceCheckpoint();

    useRouteStore.getState().advanceCheckpoint();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'arrived',
      destination,
      currentCheckpointIndex: 1,
      visitSaveStatus: 'idle',
    });
  });

  it('allows only one visit save at a time and marks successful completion', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);
    useRouteStore.getState().advanceCheckpoint();
    useRouteStore.getState().advanceCheckpoint();

    expect(useRouteStore.getState().beginVisitSave()).toBe(true);
    expect(useRouteStore.getState().beginVisitSave()).toBe(false);

    useRouteStore.getState().completeVisitSave();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'arrived',
      visitSaveStatus: 'saved',
      visitSaveError: null,
    });
    expect(useRouteStore.getState().beginVisitSave()).toBe(false);
  });

  it('records save errors and permits retry', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);
    useRouteStore.getState().advanceCheckpoint();
    useRouteStore.getState().advanceCheckpoint();
    useRouteStore.getState().beginVisitSave();

    useRouteStore.getState().failVisitSave('Network unavailable');

    expect(useRouteStore.getState()).toMatchObject({
      status: 'arrived',
      visitSaveStatus: 'error',
      visitSaveError: 'Network unavailable',
    });
    useRouteStore.getState().retryVisitSave();
    expect(useRouteStore.getState().beginVisitSave()).toBe(true);
  });

  it('ignores late save results after the route has been stopped', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);
    useRouteStore.getState().advanceCheckpoint();
    useRouteStore.getState().advanceCheckpoint();
    useRouteStore.getState().beginVisitSave();
    useRouteStore.getState().stopRoute();

    useRouteStore.getState().completeVisitSave();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'idle',
      visitSaveStatus: 'idle',
      destination: null,
    });
  });

  it('does not advance checkpoints outside an active route', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);

    useRouteStore.getState().advanceCheckpoint();

    expect(useRouteStore.getState().currentCheckpointIndex).toBe(0);
  });

  it('stops the route and clears its destination without recording a visit', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().beginRoutePreparation();
    useRouteStore.getState().startRoute(walkingRoute, checkpoints);

    useRouteStore.getState().stopRoute();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'idle',
      destination: null,
      startingPoint: null,
      walkingRoute: null,
      checkpoints: [],
      currentCheckpointIndex: 0,
    });
  });
});
