import * as Network from 'expo-network';

export function useOnlineStatus(): boolean | null {
  const { isConnected, isInternetReachable } = Network.useNetworkState();

  if (isConnected === false || isInternetReachable === false) return false;
  if (isConnected === true || isInternetReachable === true) return true;
  return null;
}
