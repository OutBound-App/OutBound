import { users } from '../config/mongoCollections.js';
import bcrypt from 'bcryptjs';
import { checkEmail, checkPassword, checkUsername, validateNonEmptyString } from '../helpers.js';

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
  password = validateNonEmptyString(password);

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

export const getPublicUsers = async (userIds, context) => {
  // TODO: Fetch _id/username with users().
  // TODO: Return {id,username}; use a fallback for deleted accounts.
};
export const publicUser = (user) => {
  // TODO: Return {id,username,email} only.
};

// Input validation.

/** Validate registration and return normalized fields. */
export function registrationFields(body) {
  // TODO: Accept username (3-30), valid email (up to 254) and password only.
  // TODO: Require 8-128 password characters, untrimmed. Normalize email/usernameKey.
}

/** Validate {email,password} for authentication. */
export function loginFields(body) {
  // TODO: Check string lengths, normalize email and keep the password unchanged; invalid login returns 401 INVALID_CREDENTIALS.
}
