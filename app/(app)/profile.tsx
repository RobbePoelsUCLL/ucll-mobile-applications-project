import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { EmptyState } from '../../src/components/primitives/EmptyState';
import { Icon } from '../../src/components/primitives/Icon';
import { Screen } from '../../src/components/primitives/Screen';
import { Spinner } from '../../src/components/primitives/Spinner';
import { Stack } from '../../src/components/primitives/Stack';
import { Text } from '../../src/components/primitives/Text';
import { useAuthStore } from '../../src/state/useAuthStore';
import { getLocationsWithThemes, getVisitedLocationIds } from '../../src/services';
import type { Location } from '../../src/types';
import { colors } from '../../src/theme';

export default function ProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [visitedLocations, setVisitedLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [visitError, setVisitError] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(useCallback(() => {
    let isMounted = true;

    async function loadVisitedLocations() {
      setIsLoading(true);
      setVisitError('');

      try {
        const [locationIds, locations] = await Promise.all([
          getVisitedLocationIds(),
          getLocationsWithThemes(),
        ]);
        if (!isMounted) return;

        const visitedIds = new Set(locationIds);
        setVisitedLocations(locations.filter((location) => visitedIds.has(location.id)));
      } catch (loadError) {
        if (!isMounted) return;
        setVisitError(
          loadError instanceof Error
            ? loadError.message
            : 'Could not load your visited locations.',
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadVisitedLocations();
    return () => {
      isMounted = false;
    };
  }, [reloadKey]));

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
    } catch (logoutError) {
      setLogoutError(
        logoutError instanceof Error ? logoutError.message : 'Could not log out.',
      );
      setIsLoggingOut(false);
    }
  }

  return (
    <Screen padding="none" backgroundColor={colors.background}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text size="2xl" weight="bold">Your profile</Text>
          <Text size="md" color={colors.textSecondary}>
            Your account and places you’ve discovered.
          </Text>
        </View>

        <View style={styles.accountCard} testID="profile-account">
          <View style={styles.avatar}>
            <Icon name="person-outline" size={48} color={colors.primary} />
          </View>
          <Text size="lg" weight="medium" align="center" testID="profile-email">
            {user?.email ?? 'Signed-in account'}
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text size="lg" weight="bold">Visited locations</Text>
            <Text size="sm" color={colors.textSecondary}>
              Places you’ve already explored.
            </Text>
          </View>
          {!isLoading && visitError === '' && (
            <View style={styles.countBadge}>
              <Text size="sm" weight="bold" color={colors.primary}>
                {visitedLocations.length}
              </Text>
            </View>
          )}
        </View>

        {isLoading ? (
          <View style={styles.statusCard}>
            <Spinner size="large" color={colors.primary} />
            <Text color={colors.textSecondary}>Loading your visited places...</Text>
          </View>
        ) : visitError !== '' ? (
          <View style={styles.statusCard}>
            <Icon name="alert-circle-outline" size={28} color={colors.danger} />
            <Text align="center" color={colors.danger} testID="profile-error">{visitError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setReloadKey((key) => key + 1)}
              style={styles.retryButton}
              testID="retry-profile-load"
            >
              <Text weight="medium" color={colors.primary}>Try again</Text>
            </Pressable>
          </View>
        ) : visitedLocations.length === 0 ? (
          <View style={styles.statusCard}>
            <EmptyState
              title="No visits yet"
              description="Your completed surprise walks will appear here."
            />
          </View>
        ) : (
          <Stack gap="sm">
            {visitedLocations.map((location) => (
              <View
                key={location.id}
                style={styles.locationCard}
                testID={`visited-location-${location.id}`}
              >
                <View style={styles.locationIcon}>
                  <Icon name="location-outline" size={21} color={colors.primary} />
                </View>
                <View style={styles.locationCopy}>
                  <Text size="md" weight="bold">{location.name}</Text>
                  <Text
                    size="sm"
                    color={colors.textSecondary}
                    numberOfLines={3}
                  >
                    {location.description ?? 'A place you discovered on your walk.'}
                  </Text>
                </View>
              </View>
            ))}
          </Stack>
        )}

        {logoutError !== '' && (
          <Text size="sm" color={colors.danger} testID="profile-logout-error">
            {logoutError}
          </Text>
        )}

        <View style={styles.logoutSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            accessibilityState={{ disabled: isLoggingOut }}
            disabled={isLoggingOut}
            onPress={() => void handleLogout()}
            style={[styles.logoutButton, isLoggingOut && styles.disabledButton]}
            testID="logout"
          >
            {isLoggingOut ? (
              <Spinner color={colors.danger} />
            ) : (
              <Icon name="log-out-outline" size={20} color={colors.danger} />
            )}
            <Text size="md" weight="bold" color={colors.danger}>
              {isLoggingOut ? 'Logging out...' : 'Log out'}
            </Text>
          </Pressable>
        </View>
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
    paddingTop: 24,
    paddingBottom: 28,
    flexGrow: 1,
    gap: 18,
  },
  header: { gap: 4, marginBottom: 2 },
  accountCard: {
    alignItems: 'center',
    gap: 14,
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  countBadge: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  locationIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  locationCopy: { flex: 1, gap: 4 },
  statusCard: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 22,
    minHeight: 150,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
  },
  logoutSection: {
    marginTop: 'auto',
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  logoutButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efc7c3',
    backgroundColor: '#fff5f4',
  },
  disabledButton: { opacity: 0.65 },
});
