import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewErrorEvent } from 'react-native-webview/lib/WebViewTypes';
import { cartoAttribution, cartoRasterTileUrl } from '../../lib/cartoBasemap';
import type { Coordinates } from '../../domain/locationSelection';
import type { CartoMapProps } from './CartoMap.types';

function createMapHtml(
  center: Coordinates,
  position: Coordinates,
  checkpoint: Coordinates,
): string {
  return `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
    <style>
      html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; }
      .leaflet-control-attribution { font-size: 10px; }
    </style>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  </head>
  <body>
    <div id="map"></div>
    <script>
      const map = L.map('map', { zoomControl: true }).setView(
        [${center.latitude}, ${center.longitude}],
        15
      );
      const tiles = L.tileLayer('${cartoRasterTileUrl}', {
        maxZoom: 20,
        attribution: '${cartoAttribution}'
      }).addTo(map);
      tiles.on('tileerror', () => {
        window.ReactNativeWebView.postMessage('carto-tile-error');
      });
      const marker = L.circleMarker(
        [${position.latitude}, ${position.longitude}],
        { radius: 9, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }
      ).addTo(map);
      const checkpointMarker = L.circleMarker(
        [${checkpoint.latitude}, ${checkpoint.longitude}],
        { radius: 8, color: '#ffffff', weight: 3, fillColor: '#ea580c', fillOpacity: 1 }
      ).addTo(map);
      window.updateMapPosition = (latitude, longitude, checkpointLatitude, checkpointLongitude) => {
        marker.setLatLng([latitude, longitude]);
        checkpointMarker.setLatLng([checkpointLatitude, checkpointLongitude]);
        map.panTo([latitude, longitude], { animate: true, duration: 0.25 });
      };
    </script>
  </body>
</html>`;
}

export function CartoMap({ center, currentPosition, checkpoint, onError }: CartoMapProps) {
  const webView = useRef<WebView>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [initialHtml] = useState(() => createMapHtml(center, currentPosition, checkpoint));

  useEffect(() => {
    if (!isLoaded) return;
    webView.current?.injectJavaScript(
      `window.updateMapPosition(${currentPosition.latitude}, ${currentPosition.longitude}, ${checkpoint.latitude}, ${checkpoint.longitude}); true;`,
    );
  }, [
    checkpoint.latitude,
    checkpoint.longitude,
    currentPosition.latitude,
    currentPosition.longitude,
    isLoaded,
  ]);

  function handleError(event: WebViewErrorEvent) {
    onError?.(`Map preview failed to load: ${event.nativeEvent.description}`);
  }

  return (
    <View style={styles.container}>
      <WebView
        ref={webView}
        source={{ html: initialHtml, baseUrl: 'https://localhost' }}
        originWhitelist={[
          'https://localhost',
          'https://unpkg.com',
          'https://www.openstreetmap.org',
          'https://carto.com',
        ]}
        javaScriptEnabled
        scrollEnabled={false}
        nestedScrollEnabled
        onLoadEnd={() => setIsLoaded(true)}
        onError={handleError}
        onMessage={(event) => {
          if (event.nativeEvent.data === 'carto-tile-error') {
            onError?.('CARTO map tiles could not be loaded. Check your connection and map API key.');
          }
        }}
        accessibilityLabel="Map showing your current location"
        style={styles.map}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 340,
    overflow: 'hidden',
    borderRadius: 12,
  },
  map: {
    flex: 1,
  },
});
