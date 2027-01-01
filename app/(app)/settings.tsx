import { View, StyleSheet } from 'react-native';
import { colors } from '../../src/theme';

export default function SettingsScreen() {
  return <View style={styles.screen} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
