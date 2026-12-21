import { create } from 'zustand';
import type { Location } from '../types';
import type { Coordinates } from '../domain/locationSelection';
import type { WalkingRoute } from '../types';

type RouteStatus = 'idle' | 'ready' | 'preparing' | 'active';

interface RouteState {
  status: RouteStatus;
  destination: Location | null;
  startingPoint: Coordinates | null;
  walkingRoute: WalkingRoute | null;
  prepareRoute: (destination: Location, startingPoint: Coordinates) => void;
  beginRoutePreparation: () => void;
  startRoute: (walkingRoute: WalkingRoute) => void;
  routePreparationFailed: () => void;
  stopRoute: () => void;
}

export const useRouteStore = create<RouteState>((set) => ({
  status: 'idle',
  destination: null,
  startingPoint: null,
  walkingRoute: null,
  prepareRoute: (destination, startingPoint) =>
    set({ status: 'ready', destination, startingPoint, walkingRoute: null }),
  beginRoutePreparation: () =>
    set((state) => (state.status === 'ready' ? { status: 'preparing' } : state)),
  startRoute: (walkingRoute) =>
    set((state) =>
      state.status === 'preparing' ? { status: 'active', walkingRoute } : state,
    ),
  routePreparationFailed: () =>
    set((state) =>
      state.status === 'preparing' ? { status: 'ready', walkingRoute: null } : state,
    ),
  stopRoute: () =>
    set({ status: 'idle', destination: null, startingPoint: null, walkingRoute: null }),
}));
