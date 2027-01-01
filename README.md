# Mobile Applications App Project

## Map prototype

The route preview uses CARTO's Voyager raster basemap, based on OpenStreetMap data. The PWA renders it with Leaflet; native iOS and Android render the same Leaflet map inside a WebView. The map displays the user's current position and only the next checkpoint; it does not show the destination.

Create a CARTO Basemaps API key at <https://carto.com/basemaps/> and add it to the local `.env` file:

```env
EXPO_PUBLIC_CARTO_API_KEY = <carto-api-key>
```

Restart Expo after changing environment variables. CARTO keys are included in client apps, so restrict the key to the app's web origin and native applications. Keep the OpenStreetMap and CARTO attribution shown on the map.

## Walking route prototype

The app requests a hidden walking route from GraphHopper when **Start route** is selected. Add your GraphHopper API key to `.env`:

```env
EXPO_PUBLIC_GRAPHHOPPER_API_KEY = <graphhopper-api-key>
```

The API key is bundled into client apps and can be extracted. Use a restricted key if GraphHopper supports the restrictions needed for your apps; for production, proxy requests through a trusted backend. The full generated route and destination remain hidden; the map reveals checkpoints one at a time. If three consecutive location fixes with accuracy of 50 m or better put the user more than 75 m from the route, the app requests a replacement route to the same hidden destination. Users can also request a reroute if a checkpoint is inaccessible. On arrival, the app saves the visit to the authenticated user's visit history; writes are idempotent for the `(user_id, location_id)` unique constraint.
