import { useEffect } from 'react';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../src/state/useAuthStore';
import { View, StyleSheet } from 'react-native';
import { Spinner } from '../src/components/primitives/Spinner';
import { Text } from '../src/components/primitives/Text';
import { colors, spacing } from '../src/theme';

export default function RootLayout() {
  const initializeSession = useAuthStore((state) => state.initializeSession);
  const [fontsLoaded, fontError] = useFonts(Ionicons.font);

  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const manifestUrl = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href;
    const serviceWorkerUrl = manifestUrl
      ? new URL('sw.js', manifestUrl)
      : new URL('./sw.js', document.baseURI);

    void navigator.serviceWorker.register(serviceWorkerUrl).catch((error: unknown) => {
      console.error('Could not register the PWA service worker.', error);
    });
  }, []);

  if (!fontsLoaded && fontError === null) {
    return (
      <View style={styles.fontLoading}>
        <Spinner size="large" color={colors.primary} />
        <Text color={colors.textSecondary}>Loading the app...</Text>
      </View>
    );
  }

  if (fontError !== null) {
    return (
      <View style={styles.fontError}>
        <Text size="lg" weight="bold">Could not load the app icon font</Text>
        <Text color={colors.danger}>{fontError.message}</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.app}>
        <Slot />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  fontLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  fontError: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
});
