import { beforeEach, describe, expect, it } from 'vitest';
import type { Location } from '../types';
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

  it('starts a prepared route without removing its private destination state', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);

    useRouteStore.getState().startRoute();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'active',
      destination,
      startingPoint,
    });
  });

  it('does not start a route when no destination has been prepared', () => {
    useRouteStore.getState().startRoute();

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

  it('stops the route and clears its destination without recording a visit', () => {
    useRouteStore.getState().prepareRoute(destination, startingPoint);
    useRouteStore.getState().startRoute();

    useRouteStore.getState().stopRoute();

    expect(useRouteStore.getState()).toMatchObject({
      status: 'idle',
      destination: null,
      startingPoint: null,
    });
  });
});
