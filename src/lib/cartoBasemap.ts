const cartoApiKey = process.env.EXPO_PUBLIC_CARTO_API_KEY ?? '';
const apiKeyQuery = cartoApiKey === '' ? '' : `?key=${encodeURIComponent(cartoApiKey)}`;

export const isCartoBasemapConfigured = cartoApiKey !== '';
export const cartoRasterTileUrl =
  `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png${apiKeyQuery}`;
export const cartoAttribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> &copy; <a href="https://carto.com/">CARTO</a>';
