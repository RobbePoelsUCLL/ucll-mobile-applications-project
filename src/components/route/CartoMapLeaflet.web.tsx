import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { cartoAttribution, cartoRasterTileUrl } from '../../lib/cartoBasemap';
import type { CartoMapProps } from './CartoMap.types';

function FollowPosition({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();

  useEffect(() => {
    map.panTo([latitude, longitude], { animate: true, duration: 0.25 });
  }, [latitude, longitude, map]);

  return null;
}

export function CartoMapLeaflet({
  center,
  currentPosition,
  checkpoint,
  onError,
}: CartoMapProps) {
  return (
    <MapContainer
      center={[center.latitude, center.longitude]}
      zoom={15}
      scrollWheelZoom={false}
      style={{
        height: 340,
        width: '100%',
        touchAction: 'none',
        overscrollBehavior: 'contain',
      }}
    >
      <FollowPosition
        latitude={currentPosition.latitude}
        longitude={currentPosition.longitude}
      />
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
      <CircleMarker
        center={[checkpoint.latitude, checkpoint.longitude]}
        radius={8}
        pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#ea580c', fillOpacity: 1 }}
      />
    </MapContainer>
  );
}
