import 'dotenv/config';

export const mongoConfig = {
  serverUrl: process.env.MONGO_URI || 'mongodb://localhost:27017/?replicaSet=rs0',
  database: 'outbound'
};

// TODO: Read the optional Google embed key; restrict its API and website access.
