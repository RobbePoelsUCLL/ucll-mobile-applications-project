import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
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
} from '../../src/services';
import { selectRandomLocation } from '../../src/domain/locationSelection';
import type { Location as LocationType, Theme } from '../../src/types';
import { useRouteStore } from '../../src/state/useRouteStore';

const RADIUS_OPTIONS = [1, 3, 5, 10, 25];

export default function HomeScreen() {
  const { user, logout } = useAuthStore();
  const routeStatus = useRouteStore((state) => state.status);
  const prepareRoute = useRouteStore((state) => state.prepareRoute);
  const startRoute = useRouteStore((state) => state.startRoute);
  const stopRoute = useRouteStore((state) => state.stopRoute);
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
  const [noMatches, setNoMatches] = useState(false);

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
    };
  }, []);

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
  }

  async function handleLogout() {
    stopRoute();
    await logout();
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
        ) : routeStatus === 'active' ? (
          <EmptyState
            title="Your surprise route has started"
            description="Checkpoint guidance will be added next. Stopping now will keep the destination hidden."
            action={
              <StyledButton
                label="Stop route"
                onPress={stopRoute}
                variant="secondary"
                testID="stop-route"
              />
            }
          />
        ) : routeStatus === 'ready' ? (
          <EmptyState
            title="Your surprise is ready"
            description="Start the route when you are ready. The destination will stay hidden."
            action={
              <Stack gap="sm">
                <StyledButton
                  label="Start route"
                  onPress={startRoute}
                  testID="start-route"
                />
                <StyledButton
                  label="Cancel"
                  onPress={stopRoute}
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

