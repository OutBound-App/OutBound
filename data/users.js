import { users } from '../config/mongoCollections.js';
import bcrypt from 'bcryptjs';

export const createUser = async (
  username,
  password,
  email,
) => {
  // TODO: Validate inputs and normalize email/usernameKey.
  // TODO: Hash the password; return 409 DUPLICATE_ACCOUNT for duplicates.
  // TODO: Save username, usernameKey, email, hashedPassword and timestamps. MongoDB adds _id.
  // TODO: Return {id,username,email}. Do not sign in or return the hash.
};

export const authenticateUser = async (email, password) => {
  // TODO: Validate email/password, normalize email and check the password hash.
  // TODO: Keep passwords untrimmed; return a public user or 401 INVALID_CREDENTIALS.
};

export const getPublicUsers = async (userIds, context) => {
  // TODO: Fetch _id/username with users(); reuse context.session if provided.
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
