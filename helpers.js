// Shared validation and error helpers.
import validator from 'validator';
import { ObjectId } from 'mongodb';

export function validateString(str, paramName = 'str') {
  if (typeof str !== 'string') throw `${paramName} must be a string`;
}

export function validateNonEmptyString(str, paramName = 'str') {
  if (typeof str !== 'string') throw `${paramName} must be a string`;
  str = str.trim();
  if (str.length === 0) throw `${paramName} must not be empty`;
  return str;
}

export function validateNonEmptyStringRaw(str, paramName = 'str') {
  if (typeof str !== 'string') throw `${paramName} must be a string`;
  if (str.length === 0) throw `${paramName} must not be empty`;
  return str;
}

export function validateStringLength(str, minLength, maxLength, paramName) {
  if (str.length < minLength || str.length > maxLength)
    throw `${paramName} length must be between ${minLength} and ${maxLength}`;
}

export function checkUsername(username) {
  username = validateNonEmptyString(username, 'username');
  validateStringLength(username, 5, 15, 'username');
  if (/[^a-zA-Z0-9_-]/.test(username))
    throw 'username can only contain letters, numbers, underscores, and dashes';

  return username;
}

export function checkPassword(password) {
  validateNonEmptyStringRaw(password, 'password');
  validateStringLength(password, 8, 100, 'password');
  if (!/[0-9]/.test(password)) throw 'password must contain at least one number';
  if (!/[a-zA-Z]/.test(password)) throw 'password must contain at least one letter';

  return password;
}

export function checkEmail(email) {
  email = validateNonEmptyString(email, 'email');
  email = email.toLowerCase();
  if (!validator.isEmail(email)) throw 'email must be a valid email format';
  return email;
}

export function fail(status, code, message, fields = {}) {
  throw Object.assign(new Error(message), { status, code, fields });
}

export function invalidField(field, message) {
  fail(400, 'VALIDATION_ERROR', `Invalid ${field}: ${message}`, {
    [field]: message,
  });
}

export function parseObjectId(value, field = 'id') {
  const id = validateTextField({ [field]: value }, field, Infinity);
  if (!ObjectId.isValid(id)) {
    invalidField(field, 'Expected a 24-character hexadecimal ID');
  }
  return ObjectId.createFromHexString(id);
}

export function validateAllowedFields(body, allowed) {
  if (!isPlainObject(body)) invalidField('body', 'Expected an object');

  const unknown = Object.keys(body).filter((field) => !allowed.includes(field));
  if (unknown.length > 0) {
    const fields = Object.fromEntries(unknown.map((field) => [field, 'Unknown field']));
    fail(400, 'VALIDATION_ERROR', 'Request body contains unknown fields.', fields);
  }
}

export function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function validateTextField(body, name, max, required = true) {
  const hasField = Object.hasOwn(body, name);
  if (!hasField && !required) return '';

  const value = hasField ? body[name] : undefined;
  if (typeof value !== 'string') invalidField(name, 'Expected a string');

  const trimmed = value.trim();
  if (required && trimmed.length === 0) invalidField(name, 'String cannot be empty');
  if (trimmed.length > max) invalidField(name, `Must be at most ${max} characters`);

  return trimmed;
}

export function returnError(error, res) {
  if (
    Number.isInteger(error?.status) &&
    error.status >= 400 &&
    error.status < 500 &&
    typeof error.code === 'string'
  ) {
    return res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        fields: error.fields ?? {},
      },
    });
  }

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong.',
      fields: {},
    },
  });
}
