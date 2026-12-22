import { useEffect, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../primitives/Text';
import type { CartoMapProps } from './CartoMap.types';

export function CartoMap({ center, currentPosition, checkpoint, onError }: CartoMapProps) {
  const [LeafletMap, setLeafletMap] = useState<ComponentType<CartoMapProps> | null>(null);

  useEffect(() => {
    let isMounted = true;

    import('./CartoMapLeaflet.web').then(({ CartoMapLeaflet }) => {
      if (isMounted) setLeafletMap(() => CartoMapLeaflet);
    }).catch(() => {
      if (isMounted) onError?.('The web map could not be loaded.');
    });

    return () => {
      isMounted = false;
    };
  }, [onError]);

  if (LeafletMap !== null) {
    return (
      <LeafletMap
        center={center}
        currentPosition={currentPosition}
        checkpoint={checkpoint}
        onError={onError}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Text>Loading map...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 340,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
