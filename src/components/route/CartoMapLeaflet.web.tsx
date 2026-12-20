import { CircleMarker, MapContainer, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { cartoAttribution, cartoRasterTileUrl } from '../../lib/cartoBasemap';
import type { CartoMapProps } from './CartoMap.types';

export function CartoMapLeaflet({ center, currentPosition, onError }: CartoMapProps) {
  return (
    <MapContainer
      center={[center.latitude, center.longitude]}
      zoom={15}
      scrollWheelZoom={false}
      style={{ height: 340, width: '100%' }}
    >
      <TileLayer
        url={cartoRasterTileUrl}
        attribution={cartoAttribution}
        eventHandlers={{
          tileerror: () =>
            onError?.('CARTO map tiles could not be loaded. Check your connection and map API key.'),
        }}
      />
      <CircleMarker
        center={[currentPosition.latitude, currentPosition.longitude]}
        radius={9}
        pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
      />
    </MapContainer>
  );
}
