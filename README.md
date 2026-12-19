# Mobile Applications App Project

## Map prototype

The route preview uses CARTO's Voyager raster basemap, based on OpenStreetMap data. The PWA renders it with Leaflet; native iOS and Android render the same Leaflet map inside a WebView. The prototype displays the user's current position only and does not send the destination to the map.

Create a CARTO Basemaps API key at <https://carto.com/basemaps/> and add it to the local `.env` file:

```env
EXPO_PUBLIC_CARTO_API_KEY = <carto-api-key>
```

Restart Expo after changing environment variables. CARTO keys are included in client apps, so restrict the key to the app's web origin and native applications. Keep the OpenStreetMap and CARTO attribution shown on the map.
