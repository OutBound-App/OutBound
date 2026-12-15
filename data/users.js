import { users } from '../config/mongoCollections.js';
import bcrypt from 'bcryptjs';
import { checkEmail, checkPassword, checkUsername, validateNonEmptyStringRaw } from '../helpers.js';

const SALT_ROUNDS = 16;

export const createUser = async (username, password, email) => {
  username = checkUsername(username);
  const usernameKey = username.toLowerCase();
  password = checkPassword(password);
  email = checkEmail(email);

  const usersCollection = await users();
  const existingUser = await usersCollection.findOne({
    $or: [
      {
        usernameKey: usernameKey,
      },
      {
        email: email,
      },
    ],
  });

  if (existingUser) throw 'DUPLICATE_ACCOUNT';
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const now = new Date();

  const insertInfo = await usersCollection.insertOne({
    username,
    usernameKey,
    email,
    hashedPassword,
    createdAt: now,
    updatedAt: now,
  });

  const newUser = await usersCollection.findOne(
    {
      _id: insertInfo.insertedId,
    },
    {
      projection: {
        _id: 1,
        username: 1,
        email: 1,
      },
    },
  );

  if (!newUser) throw 'error creating user';

  return newUser;
};

export const authenticateUser = async (email, password) => {
  // TODO: Validate email/password, normalize email and check the password hash.
  // TODO: Keep passwords untrimmed; return a public user or 401 INVALID_CREDENTIALS.
  email = checkEmail(email);
  password = validateNonEmptyStringRaw(password);

  const usersCollection = await users();

  const foundUser = await usersCollection.findOne({
    email: email,
  });
  if (!foundUser) throw 'INVALID_CREDENTIALS';

  const compare = await bcrypt.compare(password, foundUser.hashedPassword);
  if (!compare) throw 'INVALID_CREDENTIALS';

  const returnUser = {
    _id: foundUser._id,
    email: foundUser.email,
    username: foundUser.username,
  };

  return returnUser;
};
