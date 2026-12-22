import { create } from 'zustand';
import type { Location } from '../types';
import type { Coordinates } from '../domain/locationSelection';
import type { RouteCheckpoint, WalkingRoute } from '../types';

type RouteStatus = 'idle' | 'ready' | 'preparing' | 'active' | 'arrived';

interface RouteState {
  status: RouteStatus;
  destination: Location | null;
  startingPoint: Coordinates | null;
  walkingRoute: WalkingRoute | null;
  checkpoints: RouteCheckpoint[];
  currentCheckpointIndex: number;
  prepareRoute: (destination: Location, startingPoint: Coordinates) => void;
  beginRoutePreparation: () => void;
  startRoute: (walkingRoute: WalkingRoute, checkpoints: RouteCheckpoint[]) => void;
  advanceCheckpoint: () => void;
  routePreparationFailed: () => void;
  stopRoute: () => void;
}

export const useRouteStore = create<RouteState>((set) => ({
  status: 'idle',
  destination: null,
  startingPoint: null,
  walkingRoute: null,
  checkpoints: [],
  currentCheckpointIndex: 0,
  prepareRoute: (destination, startingPoint) =>
    set({ status: 'ready', destination, startingPoint, walkingRoute: null, checkpoints: [] }),
  beginRoutePreparation: () =>
    set((state) => (state.status === 'ready' ? { status: 'preparing' } : state)),
  startRoute: (walkingRoute, checkpoints) =>
    set((state) =>
      state.status === 'preparing'
        ? { status: 'active', walkingRoute, checkpoints, currentCheckpointIndex: 0 }
        : state,
    ),
  advanceCheckpoint: () =>
    set((state) => {
      if (state.status !== 'active') return state;

      const nextCheckpointIndex = state.currentCheckpointIndex + 1;
      if (nextCheckpointIndex >= state.checkpoints.length) {
        return { status: 'arrived' };
      }

      return { currentCheckpointIndex: nextCheckpointIndex };
    }),
  routePreparationFailed: () =>
    set((state) =>
      state.status === 'preparing'
        ? {
            status: 'ready',
            walkingRoute: null,
            checkpoints: [],
            currentCheckpointIndex: 0,
          }
        : state,
    ),
  stopRoute: () =>
    set({
      status: 'idle',
      destination: null,
      startingPoint: null,
      walkingRoute: null,
      checkpoints: [],
      currentCheckpointIndex: 0,
    }),
}));
