import 'dotenv/config';

export const mongoConfig = {
  serverUrl: process.env.MONGO_URI || 'mongodb://localhost:27017/',
  database: 'outbound',
};

export const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY || '';
export const googleMapsMapId = process.env.GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
