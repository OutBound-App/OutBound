function validateString(str, paramName = 'str') {
  if (typeof str !== 'string') throw `${paramName} must be a string`;
}

function validateNonEmptyStringRaw(str, paramName = 'str') {
  if (typeof str !== 'string') throw `${paramName} must be a string`;
  if (str.length === 0) throw `${paramName} must not be empty`;
  return str;
}

function validateNonEmptyString(str, paramName = 'str') {
  if (typeof str !== 'string') throw `${paramName} must be a string`;
  str = str.trim();
  if (str.length === 0) throw `${paramName} must not be empty`;
  return str;
}

function validateStringLength(str, minLength, maxLength, paramName) {
  if (str.length < minLength || str.length > maxLength)
    throw `${paramName} length must be between ${minLength} and ${maxLength}`;
}

function checkUsername(username) {
  username = validateNonEmptyString(username, 'username');
  validateStringLength(username, 5, 15, 'username');
  if (/[^a-zA-Z0-9_-]/.test(username))
    throw 'username can only contain letters, numbers, underscores, and dashes';

  return username;
}

function checkPassword(password) {
  validateNonEmptyStringRaw(password, 'password');
  validateStringLength(password, 8, 100, 'password');
  if (!/[0-9]/.test(password)) throw 'password must contain at least one number';
  if (!/[a-zA-Z]/.test(password)) throw 'password must contain at least one letter';

  return password;
}
