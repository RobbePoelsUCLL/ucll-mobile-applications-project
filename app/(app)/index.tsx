import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../src/state/useAuthStore';
import { Screen } from '../../src/components/primitives/Screen';
import { Stack } from '../../src/components/primitives/Stack';
import { Text } from '../../src/components/primitives/Text';
import { Checkbox } from '../../src/components/primitives/Checkbox';
import { Radio } from '../../src/components/primitives/Radio';
import { EmptyState } from '../../src/components/primitives/EmptyState';
import { Spinner } from '../../src/components/primitives/Spinner';
import { StyledButton } from '../../src/components/StyledButton';
import {
  getLocationsWithThemes,
  getThemes,
  getVisitedLocationIds,
  saveVisit,
  getWalkingRoute,
} from '../../src/services';
import {
  calculateDistanceKm,
  selectRandomLocation,
  type Coordinates,
} from '../../src/domain/locationSelection';
import {
  DEFAULT_CHECKPOINT_ARRIVAL_RADIUS_METERS,
  DEFAULT_OFF_ROUTE_THRESHOLD_METERS,
  distanceToRouteMeters,
  generateRouteCheckpoints,
  isWithinCheckpointRadius,
} from '../../src/domain/routeCheckpoints';
import type { Location as LocationType, Theme } from '../../src/types';
import { useRouteStore } from '../../src/state/useRouteStore';
import { CartoMap } from '../../src/components/route/CartoMap';
import { isCartoBasemapConfigured } from '../../src/lib/cartoBasemap';

const RADIUS_OPTIONS = [1, 3, 5, 10, 25];
const MAX_OFF_ROUTE_LOCATION_ACCURACY_METERS = 50;
const REQUIRED_OFF_ROUTE_READINGS = 3;

export default function HomeScreen() {
  const { user, logout } = useAuthStore();
  const routeStatus = useRouteStore((state) => state.status);
  const prepareRoute = useRouteStore((state) => state.prepareRoute);
  const startRoute = useRouteStore((state) => state.startRoute);
  const beginRoutePreparation = useRouteStore((state) => state.beginRoutePreparation);
  const routePreparationFailed = useRouteStore((state) => state.routePreparationFailed);
  const beginReroute = useRouteStore((state) => state.beginReroute);
  const completeReroute = useRouteStore((state) => state.completeReroute);
  const failReroute = useRouteStore((state) => state.failReroute);
  const isRerouting = useRouteStore((state) => state.isRerouting);
  const stopRoute = useRouteStore((state) => state.stopRoute);
  const startingPoint = useRouteStore((state) => state.startingPoint);
  const selectedDestination = useRouteStore((state) => state.destination);
  const walkingRoute = useRouteStore((state) => state.walkingRoute);
  const currentCheckpoint = useRouteStore((state) =>
    state.checkpoints[state.currentCheckpointIndex] ?? null,
  );
  const advanceCheckpoint = useRouteStore((state) => state.advanceCheckpoint);
  const visitSaveStatus = useRouteStore((state) => state.visitSaveStatus);
  const visitSaveError = useRouteStore((state) => state.visitSaveError);
  const beginVisitSave = useRouteStore((state) => state.beginVisitSave);
  const completeVisitSave = useRouteStore((state) => state.completeVisitSave);
  const failVisitSave = useRouteStore((state) => state.failVisitSave);
  const retryVisitSave = useRouteStore((state) => state.retryVisitSave);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [locations, setLocations] = useState<LocationType[]>([]);
  const [visitedLocationIds, setVisitedLocationIds] = useState<number[]>([]);
  const [selectedThemeIds, setSelectedThemeIds] = useState<number[]>([]);
  const [maxDistanceKm, setMaxDistanceKm] = useState(5);
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [isLocationLoading, setIsLocationLoading] = useState(true);
  const [isSelecting, setIsSelecting] = useState(false);
  const [error, setError] = useState('');
  const [routeError, setRouteError] = useState('');
  const [mapError, setMapError] = useState('');
  const [locationWatchError, setLocationWatchError] = useState('');
  const [hapticError, setHapticError] = useState('');
  const [noMatches, setNoMatches] = useState(false);
  const routeRequestController = useRef<AbortController | null>(null);
  const offRouteReadings = useRef(0);
  const automaticRerouteAttempted = useRef(false);
  const currentPosition =
    currentLocation === null
      ? startingPoint
      : {
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        };
  const distanceToCheckpointMeters =
    currentPosition !== null && currentCheckpoint !== null
      ? Math.round(
          calculateDistanceKm(currentPosition, currentCheckpoint.coordinate) * 1000,
        )
      : null;

  const rerouteFrom = useCallback(async (position: Coordinates) => {
    if (
      selectedDestination === null ||
      selectedDestination.latitude === null ||
      selectedDestination.longitude === null
    ) {
      setRouteError('The hidden destination is unavailable. Stop this route and choose another one.');
      return;
    }

    if (!beginReroute()) return;

    setRouteError('');
    routeRequestController.current?.abort();
    const controller = new AbortController();
    routeRequestController.current = controller;

    try {
      const route = await getWalkingRoute(
        position,
        {
          latitude: selectedDestination.latitude,
          longitude: selectedDestination.longitude,
        },
        controller.signal,
      );
      const checkpoints = generateRouteCheckpoints(route.coordinates);
      completeReroute(route, checkpoints);
      offRouteReadings.current = 0;
      automaticRerouteAttempted.current = false;
    } catch (routeRequestError) {
      if (!controller.signal.aborted) {
        failReroute();
        setRouteError(
          routeRequestError instanceof Error
            ? routeRequestError.message
            : 'Could not find another walking route. You can try again.',
        );
      }
    } finally {
      if (routeRequestController.current === controller) {
        routeRequestController.current = null;
      }
    }
  }, [beginReroute, completeReroute, failReroute, selectedDestination]);

  useEffect(() => {
    let isMounted = true;

    async function loadCatalog() {
      try {
        const [loadedThemes, loadedLocations, loadedVisitIds] = await Promise.all([
          getThemes(),
          getLocationsWithThemes(),
          getVisitedLocationIds(),
        ]);
        if (!isMounted) return;
        setThemes(loadedThemes);
        setLocations(loadedLocations);
        setVisitedLocationIds(loadedVisitIds);
      } catch (loadError) {
        if (!isMounted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Could not load locations and themes.',
        );
      } finally {
        if (isMounted) setIsCatalogLoading(false);
      }
    }

    async function loadLocation() {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          if (isMounted) setError('Location permission is required to find a location near you.');
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (isMounted) setCurrentLocation(position);
      } catch {
        if (isMounted) setError('Could not get your current location.');
      } finally {
        if (isMounted) setIsLocationLoading(false);
      }
    }

    void loadCatalog();
    void loadLocation();

    return () => {
      isMounted = false;
      routeRequestController.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (routeStatus !== 'active') return;

    let isMounted = true;
    let subscription: Location.LocationSubscription | null = null;
    const handlePosition = (position: Location.LocationObject) => {
      if (!isMounted) return;

      setCurrentLocation(position);
      setLocationWatchError('');

      const routeState = useRouteStore.getState();
      const checkpoint =
        routeState.checkpoints[routeState.currentCheckpointIndex];
      const positionCoordinates = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      if (
        routeState.status === 'active' &&
        checkpoint !== undefined &&
        Number.isFinite(positionCoordinates.latitude) &&
        Number.isFinite(positionCoordinates.longitude) &&
        isWithinCheckpointRadius(positionCoordinates, checkpoint.coordinate)
      ) {
        advanceCheckpoint();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
          .catch(() => setHapticError('Checkpoint reached, but vibration feedback was unavailable.'));
      }

      const accuracy = position.coords.accuracy;
      if (
        routeState.status === 'active' &&
        !routeState.isRerouting &&
        routeState.walkingRoute !== null &&
        accuracy !== null &&
        Number.isFinite(accuracy) &&
        accuracy <= MAX_OFF_ROUTE_LOCATION_ACCURACY_METERS
      ) {
        const distanceFromRoute = distanceToRouteMeters(
          positionCoordinates,
          routeState.walkingRoute.coordinates,
        );
        if (distanceFromRoute > DEFAULT_OFF_ROUTE_THRESHOLD_METERS) {
          offRouteReadings.current += 1;
          if (
            offRouteReadings.current >= REQUIRED_OFF_ROUTE_READINGS &&
            !automaticRerouteAttempted.current
          ) {
            automaticRerouteAttempted.current = true;
            void rerouteFrom(positionCoordinates);
          }
        } else {
          offRouteReadings.current = 0;
          automaticRerouteAttempted.current = false;
        }
      } else if (routeState.status === 'active') {
        offRouteReadings.current = 0;
      }
    };

    if (Platform.OS === 'web') {
      if (!navigator.geolocation) {
        setLocationWatchError('Live location updates are unavailable. The map shows your last known position.');
      } else {
        const watchId = navigator.geolocation.watchPosition(
          (position) =>
            handlePosition({
              coords: {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                altitude: position.coords.altitude,
                accuracy: position.coords.accuracy,
                altitudeAccuracy: position.coords.altitudeAccuracy,
                heading: position.coords.heading,
                speed: position.coords.speed,
              },
              timestamp: position.timestamp,
            }),
          () => {
            if (isMounted) {
              setLocationWatchError('Live location updates are unavailable. The map shows your last known position.');
            }
          },
          { enableHighAccuracy: false, maximumAge: 0, timeout: 10000 },
        );
        return () => {
          isMounted = false;
          navigator.geolocation.clearWatch(watchId);
        };
      }
    } else {
      void Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 5,
          timeInterval: 5000,
        },
        handlePosition,
      )
        .then((locationSubscription) => {
          if (isMounted) {
            subscription = locationSubscription;
          } else {
            locationSubscription.remove();
          }
        })
        .catch(() => {
          if (isMounted) {
            setLocationWatchError('Live location updates are unavailable. The map shows your last known position.');
          }
        });
    }

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, [advanceCheckpoint, rerouteFrom, routeStatus]);

  useEffect(() => {
    if (
      routeStatus !== 'arrived' ||
      selectedDestination === null ||
      !beginVisitSave()
    ) {
      return;
    }

    void saveVisit(selectedDestination.id)
      .then(completeVisitSave)
      .catch((visitError: unknown) => {
        failVisitSave(
          visitError instanceof Error ? visitError.message : 'Could not save this visit.',
        );
      });
  }, [
    beginVisitSave,
    completeVisitSave,
    failVisitSave,
    routeStatus,
    selectedDestination,
  ]);

  function toggleTheme(themeId: number) {
    setSelectedThemeIds((current) =>
      current.includes(themeId)
        ? current.filter((id) => id !== themeId)
        : [...current, themeId],
    );
    setNoMatches(false);
    stopRoute();
    setError('');
  }

  function expandRadius() {
    const currentIndex = RADIUS_OPTIONS.indexOf(maxDistanceKm);
    const nextRadius = RADIUS_OPTIONS[Math.min(currentIndex + 1, RADIUS_OPTIONS.length - 1)];
    setMaxDistanceKm(nextRadius);
    setNoMatches(false);
    stopRoute();
  }

  function changeCategories() {
    setSelectedThemeIds([]);
    setNoMatches(false);
    stopRoute();
  }

  async function findLocation() {
    setError('');
    setNoMatches(false);

    if (selectedThemeIds.length === 0) {
      setError('Select at least one category.');
      return;
    }

    if (currentLocation === null) {
      setError('Your current location is required to find a nearby location.');
      return;
    }

    setIsSelecting(true);
    const selectedLocation = selectRandomLocation(locations, {
      startingPoint: {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      },
      maxDistanceKm,
      selectedThemeIds,
      visitedLocationIds,
    });
    setIsSelecting(false);

    if (selectedLocation === null) {
      setNoMatches(true);
      return;
    }

    prepareRoute(selectedLocation, {
      latitude: currentLocation.coords.latitude,
      longitude: currentLocation.coords.longitude,
    });
    setRouteError('');
  }

  async function handleStartRoute() {
    if (selectedDestination === null || startingPoint === null) {
      setRouteError('The selected location is no longer available. Please choose another one.');
      return;
    }

    setRouteError('');
    offRouteReadings.current = 0;
    automaticRerouteAttempted.current = false;
    beginRoutePreparation();
    const controller = new AbortController();
    routeRequestController.current = controller;

    try {
      const route = await getWalkingRoute(
        startingPoint,
        {
          latitude: selectedDestination.latitude ?? Number.NaN,
          longitude: selectedDestination.longitude ?? Number.NaN,
        },
        controller.signal,
      );
      const checkpoints = generateRouteCheckpoints(route.coordinates);
      startRoute(route, checkpoints);
    } catch (routeRequestError) {
      if (!controller.signal.aborted) {
        routePreparationFailed();
        setRouteError(
          routeRequestError instanceof Error
            ? routeRequestError.message
            : 'Could not generate a walking route. Please try again.',
        );
      }
    } finally {
      if (routeRequestController.current === controller) {
        routeRequestController.current = null;
      }
    }
  }

  function handleCancelRoute() {
    routeRequestController.current?.abort();
    routeRequestController.current = null;
    setRouteError('');
    stopRoute();
  }

  function handleManualReroute() {
    if (currentLocation === null) {
      setRouteError('Your current location is unavailable. Try again when location updates resume.');
      return;
    }

    void rerouteFrom({
      latitude: currentLocation.coords.latitude,
      longitude: currentLocation.coords.longitude,
    });
  }

  async function handleLogout() {
    routeRequestController.current?.abort();
    stopRoute();
    await logout();
  }

  function handleFinishRoute() {
    if (visitSaveStatus !== 'saved' || selectedDestination === null) return;

    setVisitedLocationIds((current) =>
      current.includes(selectedDestination.id)
        ? current
        : [...current, selectedDestination.id],
    );
    stopRoute();
  }

  return (
    <Screen padding="lg">
      <Stack gap="lg">
        <Stack gap="sm">
          <Text size="xl" weight="bold">Find my next location</Text>
          {user !== null && <Text size="sm">{user.email}</Text>}
        </Stack>

        {isCatalogLoading ? (
          <Spinner />
        ) : routeStatus === 'arrived' ? (
          <EmptyState
            title={selectedDestination?.name ?? 'You have arrived'}
            description={selectedDestination?.description ?? undefined}
            action={
              <Stack gap="sm">
                {visitSaveStatus === 'saving' && (
                  <>
                    <Text testID="visit-saving">Saving your visit...</Text>
                    <Spinner />
                  </>
                )}
                {visitSaveStatus === 'error' && (
                  <>
                    <Text color="red" testID="visit-save-error">
                      {visitSaveError ?? 'Could not save this visit.'}
                    </Text>
                    <StyledButton
                      label="Retry saving visit"
                      onPress={retryVisitSave}
                      testID="retry-save-visit"
                    />
                  </>
                )}
                {visitSaveStatus === 'saved' && (
                  <>
                    <Text testID="visit-saved">Added to your visited locations.</Text>
                    <StyledButton
                      label="Finish"
                      onPress={handleFinishRoute}
                      testID="finish-route"
                    />
                  </>
                )}
              </Stack>
            }
          />
        ) : routeStatus === 'active' ? (
          startingPoint === null || currentCheckpoint === null ? (
            <EmptyState
              title="Route guidance unavailable"
              description="Stop this route and choose a destination again."
              action={
                <StyledButton
                  label="Stop route"
                  onPress={handleCancelRoute}
                  variant="secondary"
                  testID="stop-route"
                />
              }
            />
          ) : (
            <Stack gap="md">
              <Text size="lg" weight="bold">Your surprise route has started</Text>
              <Text size="sm">
                Walking route generated: {((walkingRoute?.distanceMeters ?? 0) / 1000).toFixed(1)} km.
                Showing your location and the next checkpoint only.
              </Text>
              <Text size="md" weight="medium" testID="checkpoint-distance">
                Next checkpoint: {distanceToCheckpointMeters ?? '—'} m away
                {' '}(arrive within {DEFAULT_CHECKPOINT_ARRIVAL_RADIUS_METERS} m)
              </Text>
              <Text size="sm">Blue marker: you. Orange marker: next checkpoint.</Text>
              {!isCartoBasemapConfigured && (
                <Text color="red" testID="carto-key-warning">
                  Add EXPO_PUBLIC_CARTO_API_KEY to your local environment to load CARTO map tiles.
                </Text>
              )}
              {mapError !== '' && <Text color="red">{mapError}</Text>}
              {locationWatchError !== '' && <Text>{locationWatchError}</Text>}
              {hapticError !== '' && <Text>{hapticError}</Text>}
              {routeError !== '' && (
                <Text color="red" testID="reroute-error">{routeError}</Text>
              )}
              {isRerouting && (
                <Text testID="rerouting">
                  Finding another walking route. Your destination stays hidden.
                </Text>
              )}
              <CartoMap
                center={startingPoint}
                currentPosition={currentPosition ?? startingPoint}
                checkpoint={currentCheckpoint.coordinate}
                onError={setMapError}
              />
              <StyledButton
                label="Can't reach this checkpoint? Reroute"
                onPress={handleManualReroute}
                isLoading={isRerouting}
                testID="reroute-route"
              />
              <StyledButton
                label="Stop route"
                onPress={handleCancelRoute}
                variant="secondary"
                testID="stop-route"
              />
            </Stack>
          )
        ) : routeStatus === 'preparing' ? (
          <EmptyState
            title="Preparing your walking route"
            description="Finding a walkable path. Your destination stays hidden."
            action={
              <Stack gap="sm">
                <Spinner />
                <StyledButton
                  label="Cancel"
                  onPress={handleCancelRoute}
                  variant="secondary"
                  testID="cancel-route-preparation"
                />
              </Stack>
            }
          />
        ) : routeStatus === 'ready' ? (
          <EmptyState
            title="Your surprise is ready"
            description="Start the route when you are ready. The destination will stay hidden."
            action={
              <Stack gap="sm">
                {routeError !== '' && (
                  <Text color="red" testID="route-error">{routeError}</Text>
                )}
                <StyledButton
                  label="Start route"
                  onPress={handleStartRoute}
                  testID="start-route"
                />
                <StyledButton
                  label="Cancel"
                  onPress={handleCancelRoute}
                  variant="secondary"
                  testID="cancel-route"
                />
              </Stack>
            }
          />
        ) : (
          <>
            <Stack gap="sm">
              <Text size="lg" weight="bold">Categories</Text>
              {themes.length === 0 ? (
                <Text>No categories are available.</Text>
              ) : (
                themes.map((theme) => (
                  <Checkbox
                    key={theme.id}
                    label={theme.name}
                    checked={selectedThemeIds.includes(theme.id)}
                    onChange={() => toggleTheme(theme.id)}
                    testID={`theme-${theme.id}`}
                  />
                ))
              )}
            </Stack>

            <Stack gap="sm">
              <Text size="lg" weight="bold">Maximum walking radius</Text>
              {RADIUS_OPTIONS.map((radius) => (
                <Radio
                  key={radius}
                  label={`${radius} km`}
                  value={String(radius)}
                  selected={maxDistanceKm === radius}
                  onSelect={() => {
                    setMaxDistanceKm(radius);
                    setNoMatches(false);
                    stopRoute();
                  }}
                  testID={`radius-${radius}`}
                />
              ))}
            </Stack>

            {isLocationLoading ? (
              <Text>Getting your location...</Text>
            ) : (
              <Text size="sm">
                {currentLocation === null
                  ? 'Location unavailable'
                  : 'Your current location is ready'}
              </Text>
            )}

            {error !== '' && (
              <Text color="red" testID="selection-error">
                {error}
              </Text>
            )}

            {noMatches ? (
              <EmptyState
                title="No locations found"
                description="No unvisited location matches these categories within the selected radius."
                action={
                  <Stack gap="sm">
                    <StyledButton
                      label="Expand radius"
                      onPress={expandRadius}
                      testID="expand-radius"
                    />
                    <StyledButton
                      label="Change categories"
                      onPress={changeCategories}
                      variant="secondary"
                      testID="change-categories"
                    />
                  </Stack>
                }
              />
            ) : (
              <StyledButton
                label="Find location"
                onPress={findLocation}
                isLoading={isSelecting}
                testID="find-location"
              />
            )}
          </>
        )}

        <StyledButton label="Log out" onPress={handleLogout} variant="secondary" testID="logout" />
      </Stack>
    </Screen>
  );
}

