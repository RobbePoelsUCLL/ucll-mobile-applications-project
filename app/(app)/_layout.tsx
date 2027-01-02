import { useEffect } from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuthStore } from '../../src/state/useAuthStore';
import { useRouteStore } from '../../src/state/useRouteStore';
import { Spinner } from '../../src/components/primitives/Spinner';
import { Icon } from '../../src/components/primitives/Icon';
import { Text } from '../../src/components/primitives/Text';
import { colors } from '../../src/theme';
import { useOnlineStatus } from '../../src/hooks/useOnlineStatus';

export default function AppLayout() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const stopRoute = useRouteStore((state) => state.stopRoute);
  const insets = useSafeAreaInsets();
  const isOffline = useOnlineStatus() === false;

  useEffect(() => {
    if (!isAuthenticated) stopRoute();
  }, [isAuthenticated, stopRoute]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <Spinner />
      </View>
    );
  }

  if (!isAuthenticated) return <Redirect href="/login" />;

  return (
    <View style={styles.container}>
      {isOffline && (
        <View style={styles.offlineBanner} accessibilityRole="alert" testID="offline-banner">
          <Icon name="cloud-offline-outline" size={20} color={colors.danger} />
          <Text size="sm" color={colors.danger}>
            No internet connection. Some features may be unavailable.
          </Text>
        </View>
      )}
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            paddingTop: 7,
            paddingBottom:
              Platform.OS === 'android'
                ? Math.max(insets.bottom, 32)
                : insets.bottom + 7,
            height:
              Platform.OS === 'android'
                ? Math.max(70, 49 + insets.bottom)
                : undefined,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '500',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="compass-outline" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-outline" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="settings-outline" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen name="details/[id]" options={{ href: null }} />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff0ee',
  },
});
