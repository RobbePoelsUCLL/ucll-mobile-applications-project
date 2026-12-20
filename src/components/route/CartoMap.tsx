import { StyleSheet, View } from 'react-native';
import { Text } from '../primitives/Text';
import type { CartoMapProps } from './CartoMap.types';

export function CartoMap(_props: CartoMapProps) {
  return (
    <View style={styles.container}>
      <Text>Map preview is not available on this platform.</Text>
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
