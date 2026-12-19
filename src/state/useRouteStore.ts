import { create } from 'zustand';
import type { Location } from '../types';
import type { Coordinates } from '../domain/locationSelection';

type RouteStatus = 'idle' | 'ready' | 'active';

interface RouteState {
  status: RouteStatus;
  destination: Location | null;
  startingPoint: Coordinates | null;
  prepareRoute: (destination: Location, startingPoint: Coordinates) => void;
  startRoute: () => void;
  stopRoute: () => void;
}

export const useRouteStore = create<RouteState>((set) => ({
  status: 'idle',
  destination: null,
  startingPoint: null,
  prepareRoute: (destination, startingPoint) =>
    set({ status: 'ready', destination, startingPoint }),
  startRoute: () =>
    set((state) => (state.status === 'ready' ? { status: 'active' } : state)),
  stopRoute: () =>
    set({ status: 'idle', destination: null, startingPoint: null }),
}));
