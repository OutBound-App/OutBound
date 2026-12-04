import {dbConnection} from './mongoConnection.js';

const getCollectionFn = (collection) => {
  let _col = undefined;

  return async () => {
    if (!_col) {
      const db = await dbConnection();
      _col = await db.collection(collection);
    }

    return _col;
  };
};

export const users = getCollectionFn('users');
export const trips = getCollectionFn('trips');
export const events = getCollectionFn('events');
export const logs = getCollectionFn('logs');

// Collection functions.
export const getUsersCollection = await users();
export const getTripsCollection = await trips();
export const getEventsCollection = await events();
export const getLogsCollection = await logs();



