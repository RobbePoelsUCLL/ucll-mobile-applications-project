import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { Screen } from '../../src/components/primitives/Screen';
import { Stack } from '../../src/components/primitives/Stack';
import { Text } from '../../src/components/primitives/Text';
import { EmptyState } from '../../src/components/primitives/EmptyState';
import { Spinner } from '../../src/components/primitives/Spinner';
import { StyledButton } from '../../src/components/StyledButton';
import { Icon } from '../../src/components/primitives/Icon';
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
import { colors } from '../../src/theme';
import { useOnlineStatus } from '../../src/hooks/useOnlineStatus';

const RADIUS_OPTIONS = [1, 3, 5, 10, 25];
const MAX_OFF_ROUTE_LOCATION_ACCURACY_METERS = 50;
const REQUIRED_OFF_ROUTE_READINGS = 3;

export default function HomeScreen() {
  const isOffline = useOnlineStatus() === false;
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
    if (isOffline) {
      setRouteError('You are offline. Your current checkpoint remains available; reconnect to reroute.');
      return;
    }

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
  }, [beginReroute, completeReroute, failReroute, isOffline, selectedDestination]);

  useEffect(() => {
    if (!isOffline) {
      offRouteReadings.current = 0;
      automaticRerouteAttempted.current = false;
    }
  }, [isOffline]);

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
    if (isOffline) {
      setRouteError('An internet connection is needed to prepare your walking route.');
      return;
    }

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

  function handleFinishRoute() {
    if (visitSaveStatus !== 'saved' || selectedDestination === null) return;

    setVisitedLocationIds((current) =>
      current.includes(selectedDestination.id)
        ? current
        : [...current, selectedDestination.id],
    );
    stopRoute();
  }

  const title =
    routeStatus === 'active'
      ? 'Follow the checkpoints'
      : routeStatus === 'arrived'
        ? "You've made it"
        : routeStatus === 'preparing'
          ? 'Preparing your walk'
          : routeStatus === 'ready'
            ? 'Ready to start'
            : 'Start your next adventure';
  const subtitle =
    routeStatus === 'active'
      ? 'Follow the checkpoints to find your surprise destination.'
      : routeStatus === 'arrived'
        ? 'Well done! You discovered a new location.'
        : 'There are many places waiting to be discoverd.';

  return (
    <Screen padding="none" backgroundColor={colors.background}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text size="sm" weight="bold" color={colors.primary}>PathFinder</Text>
            <Text size="2xl" weight="bold">{title}</Text>
            <Text size="md" color={colors.textSecondary}>{subtitle}</Text>
          </View>
        </View>

        {isCatalogLoading ? (
          <View style={styles.stateCard}>
            <Spinner size="large" color={colors.primary} />
            <Text color={colors.textSecondary}>Getting things ready...</Text>
          </View>
        ) : routeStatus === 'arrived' ? (
          <View style={styles.stateCard}>
            <EmptyState
              title={selectedDestination?.name ?? 'You have arrived'}
              description={selectedDestination?.description ?? undefined}
              action={
                <Stack gap="md" align="stretch">
                  {visitSaveStatus === 'saving' && (
                    <View style={styles.inlineStatus}>
                      <Spinner color={colors.primary} />
                      <Text testID="visit-saving">Saving your visit...</Text>
                    </View>
                  )}
                  {visitSaveStatus === 'error' && (
                    <>
                      <Text color={colors.danger} testID="visit-save-error">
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
                      <Text align="center" color={colors.primary} testID="visit-saved">
                        Added to your visited places.
                      </Text>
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
          </View>
        ) : routeStatus === 'active' ? (
          startingPoint === null || currentCheckpoint === null ? (
            <View style={styles.stateCard}>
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
            </View>
          ) : (
            <Stack gap="md">
              <View style={styles.routeSummary}>
                <Icon name="walk-outline" size={21} color={colors.primary} />
                <Text size="md" weight="medium">
                  {((walkingRoute?.distanceMeters ?? 0) / 1000).toFixed(1)} km
                </Text>
              </View>
              <View style={styles.distanceCard}>
                <Text size="sm" color={colors.textSecondary}>DISTANCE TO NEXT CHECKPOINT</Text>
                <Text size="2xl" weight="bold" color={colors.primary} testID="checkpoint-distance">
                  {distanceToCheckpointMeters ?? '—'} m
                </Text>
                <Text size="sm" color={colors.textSecondary}>
                  Arrive within {DEFAULT_CHECKPOINT_ARRIVAL_RADIUS_METERS} m to continue
                </Text>
              </View>
              <Text size="sm" color={colors.textSecondary}>
                Walk to the orange checkpoint. The blue marker is you.
              </Text>
              {!isCartoBasemapConfigured && (
                <Text color={colors.danger} testID="carto-key-warning">
                  Add EXPO_PUBLIC_CARTO_API_KEY to your local environment to load CARTO map tiles.
                </Text>
              )}
              {mapError !== '' && <Text color={colors.danger}>{mapError}</Text>}
              {locationWatchError !== '' && (
                <Text color={colors.textSecondary}>{locationWatchError}</Text>
              )}
              {isOffline && (
                <Text size="sm" color={colors.textSecondary} testID="route-offline-guidance">
                  While offline, GPS and this checkpoint still work, but map tiles and rerouting may need an internet connection.
                </Text>
              )}
              {hapticError !== '' && <Text color={colors.textSecondary}>{hapticError}</Text>}
              {routeError !== '' && (
                <Text color={colors.danger} testID="reroute-error">{routeError}</Text>
              )}
              {isRerouting && (
                <View style={styles.inlineStatus}>
                  <Spinner color={colors.primary} />
                  <Text testID="rerouting">Finding another route. Your destination stays hidden.</Text>
                </View>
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
                disabled={isOffline}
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
          <View style={styles.stateCard}>
            <EmptyState
              title="Finding a walkable path"
              description="Your destination stays hidden while we prepare the route."
              action={
                <Stack gap="md" align="stretch">
                  <Spinner size="large" color={colors.primary} />
                  <StyledButton
                    label="Cancel"
                    onPress={handleCancelRoute}
                    variant="secondary"
                    testID="cancel-route-preparation"
                  />
                </Stack>
              }
            />
          </View>
        ) : routeStatus === 'ready' ? (
          <View style={styles.stateCard}>
            <Icon name="compass-outline" size={32} color={colors.primary} />
            <Text size="lg" weight="bold" align="center">Your route is ready!</Text>
            <Text align="center" color={colors.textSecondary}>
              The destination remains a secret for you to discover.
            </Text>
            {isOffline && (
              <Text align="center" color={colors.danger} testID="start-route-offline">
                Connect to the internet to generate your walking route.
              </Text>
            )}
            {routeError !== '' && (
              <Text color={colors.danger} testID="route-error">{routeError}</Text>
            )}
            <StyledButton
              label="Start route"
              onPress={handleStartRoute}
              disabled={isOffline}
              testID="start-route"
            />
            <StyledButton
              label="Cancel route"
              onPress={handleCancelRoute}
              variant="secondary"
              testID="cancel-route"
            />
          </View>
        ) : (
          <Stack gap="md">
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeading}>
                <View>
                  <Text size="lg" weight="bold">Choose your categories</Text>
                  <Text size="sm" color={colors.textSecondary}>
                    Select all that sound interesting to you.
                  </Text>
                </View>
                {selectedThemeIds.length > 0 && (
                  <Text size="sm" weight="medium" color={colors.primary}>
                    {selectedThemeIds.length} selected
                  </Text>
                )}
              </View>
              {themes.length === 0 ? (
                <Text color={colors.textSecondary}>No categories are available.</Text>
              ) : (
                <View style={styles.categoryGrid}>
                  {themes.map((theme) => {
                    const isSelected = selectedThemeIds.includes(theme.id);
                    return (
                      <Pressable
                        key={theme.id}
                        accessibilityRole="checkbox"
                        accessibilityLabel={theme.name}
                        accessibilityState={{ checked: isSelected }}
                        onPress={() => toggleTheme(theme.id)}
                        style={[
                          styles.categoryChip,
                          isSelected && styles.categoryChipSelected,
                        ]}
                        testID={`theme-${theme.id}`}
                      >
                        <Text
                          size="md"
                          weight="medium"
                          color={isSelected ? colors.primaryDark : colors.text}
                          numberOfLines={1}
                        >
                          {theme.name}
                        </Text>
                        {isSelected && (
                          <Icon name="checkmark-circle" size={19} color={colors.primary} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeading}>
                <View>
                  <Text size="lg" weight="bold">Maximum walking distance</Text>
                  <Text size="sm" color={colors.textSecondary}>
                    How far are you willing to walk?
                  </Text>
                </View>
              </View>
              <View style={styles.distanceOptions}>
                {RADIUS_OPTIONS.map((radius) => {
                  const isSelected = maxDistanceKm === radius;
                  return (
                    <Pressable
                      key={radius}
                      accessibilityRole="radio"
                      accessibilityLabel={`${radius} kilometers`}
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => {
                        setMaxDistanceKm(radius);
                        setNoMatches(false);
                        stopRoute();
                      }}
                      style={[
                        styles.distanceOption,
                        isSelected && styles.distanceOptionSelected,
                      ]}
                      testID={`radius-${radius}`}
                    >
                      <Text
                        size="sm"
                        weight="medium"
                        color={isSelected ? colors.primaryDark : colors.textSecondary}
                      >
                        {radius} km
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.locationStatus}>
              <View style={styles.locationIcon}>
                <Icon name="location-outline" size={19} color={colors.primary} />
              </View>
              <View style={styles.locationCopy}>
                <Text size="sm" weight="medium">
                  {isLocationLoading
                    ? 'Finding your location'
                    : currentLocation === null
                      ? 'GPS location unavailable'
                      : 'GPS location activated'}
                </Text>
                <Text size="sm" color={colors.textSecondary}>
                  {currentLocation === null
                    ? 'Allow location access to find nearby places.'
                    : 'Location data is only used to choose a nearby destination.'}
                </Text>
              </View>
              {!isLocationLoading && (
                <View
                  style={[
                    styles.locationDot,
                    currentLocation === null && styles.locationDotUnavailable,
                  ]}
                />
              )}
            </View>

            {error !== '' && (
              <View style={styles.errorCard}>
                <Icon name="alert-circle-outline" size={20} color={colors.danger} />
                <Text color={colors.danger} testID="selection-error">{error}</Text>
              </View>
            )}

            {noMatches ? (
              <View style={styles.emptyPanel}>
                <Icon name="search-outline" size={27} color={colors.textSecondary} />
                <Text size="lg" weight="bold" align="center">No places found</Text>
                <Text align="center" color={colors.textSecondary}>
                  Try a wider distance or choose different categories.
                </Text>
                <View style={styles.emptyActions}>
                  <StyledButton
                    label="Expand distance"
                    onPress={expandRadius}
                    testID="expand-radius"
                  />
                  <StyledButton
                    label="Change categories"
                    onPress={changeCategories}
                    variant="secondary"
                    testID="change-categories"
                  />
                </View>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Find a surprise location"
                accessibilityState={{ disabled: isSelecting }}
                disabled={isSelecting}
                onPress={() => void findLocation()}
                style={[styles.findButton, isSelecting && styles.findButtonDisabled]}
                testID="find-location"
              >
                {isSelecting ? (
                  <Spinner size="small" color={colors.surface} />
                ) : (
                  <>
                    <Icon name="map-outline" size={20} color={colors.surface} />
                    <Text size="lg" weight="bold" color={colors.surface}>
                      Find a surprise location
                    </Text>
                    <Icon name="arrow-forward" size={19} color={colors.surface} />
                  </>
                )}
              </Pressable>
            )}
          </Stack>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  headerCopy: { flex: 1, gap: 3 },
  sectionCard: {
    padding: 18,
    gap: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryChip: {
    flexGrow: 1,
    flexBasis: '46%',
    maxWidth: '49%',
    minHeight: 50,
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryChipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  distanceOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  distanceOption: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 3,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  distanceOptionSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  locationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
  },
  locationIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  locationCopy: { flex: 1 },
  locationDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  locationDotUnavailable: { backgroundColor: colors.danger },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#fff0ee',
  },
  findButton: {
    minHeight: 58,
    paddingHorizontal: 18,
    borderRadius: 17,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  findButtonDisabled: { opacity: 0.7 },
  emptyPanel: {
    alignItems: 'center',
    gap: 10,
    padding: 20,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  emptyActions: { width: '100%', gap: 10, marginTop: 6 },
  stateCard: {
    alignItems: 'center',
    gap: 14,
    padding: 22,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  inlineStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  routeSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
  },
  distanceCard: {
    alignItems: 'center',
    gap: 4,
    padding: 20,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
});

