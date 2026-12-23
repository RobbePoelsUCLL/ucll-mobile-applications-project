import { create } from 'zustand';
import type { Location } from '../types';
import type { Coordinates } from '../domain/locationSelection';
import type { RouteCheckpoint, WalkingRoute } from '../types';

type RouteStatus = 'idle' | 'ready' | 'preparing' | 'active' | 'arrived';
type VisitSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface RouteState {
  status: RouteStatus;
  destination: Location | null;
  startingPoint: Coordinates | null;
  walkingRoute: WalkingRoute | null;
  checkpoints: RouteCheckpoint[];
  currentCheckpointIndex: number;
  visitSaveStatus: VisitSaveStatus;
  visitSaveError: string | null;
  prepareRoute: (destination: Location, startingPoint: Coordinates) => void;
  beginRoutePreparation: () => void;
  startRoute: (walkingRoute: WalkingRoute, checkpoints: RouteCheckpoint[]) => void;
  advanceCheckpoint: () => void;
  beginVisitSave: () => boolean;
  completeVisitSave: () => void;
  failVisitSave: (message: string) => void;
  retryVisitSave: () => void;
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
  visitSaveStatus: 'idle',
  visitSaveError: null,
  prepareRoute: (destination, startingPoint) =>
    set({
      status: 'ready',
      destination,
      startingPoint,
      walkingRoute: null,
      checkpoints: [],
      currentCheckpointIndex: 0,
      visitSaveStatus: 'idle',
      visitSaveError: null,
    }),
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
        return { status: 'arrived', visitSaveStatus: 'idle', visitSaveError: null };
      }

      return { currentCheckpointIndex: nextCheckpointIndex };
    }),
  beginVisitSave: () => {
    let started = false;
    set((state) => {
      if (
        state.status !== 'arrived' ||
        state.visitSaveStatus === 'saving' ||
        state.visitSaveStatus === 'saved'
      ) {
        return state;
      }

      started = true;
      return { visitSaveStatus: 'saving', visitSaveError: null };
    });
    return started;
  },
  completeVisitSave: () =>
    set((state) =>
      state.status === 'arrived' && state.visitSaveStatus === 'saving'
        ? { visitSaveStatus: 'saved', visitSaveError: null }
        : state,
    ),
  failVisitSave: (message) =>
    set((state) =>
      state.status === 'arrived' && state.visitSaveStatus === 'saving'
        ? { visitSaveStatus: 'error', visitSaveError: message }
        : state,
    ),
  retryVisitSave: () =>
    set((state) =>
      state.status === 'arrived' && state.visitSaveStatus === 'error'
        ? { visitSaveStatus: 'idle', visitSaveError: null }
        : state,
    ),
  routePreparationFailed: () =>
    set((state) =>
      state.status === 'preparing'
        ? {
            status: 'ready',
            walkingRoute: null,
            checkpoints: [],
            currentCheckpointIndex: 0,
            visitSaveStatus: 'idle',
            visitSaveError: null,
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
      visitSaveStatus: 'idle',
      visitSaveError: null,
    }),
}));
