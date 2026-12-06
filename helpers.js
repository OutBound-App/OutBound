// Shared validation and error helpers.
import validator from "validator";

export function validateString(str, paramName = "str") {
    if (typeof str !== "string") throw `${paramName} must be a string`;
}

export function validateNonEmptyString(str, paramName = "str") {
    if (typeof str !== "string") throw `${paramName} must be a string`;
    str = str.trim();
    if (str.length === 0) throw `${paramName} must not be empty`;
    return str;
}

export function validateStringLength(str, minLength, maxLength, paramName) {
    if (str.length < minLength || str.length > maxLength)
        throw `${paramName} length must be between ${minLength} and ${maxLength}`;
}

export function checkUsername(username) {
    username = validateNonEmptyString(username, "username");
    validateStringLength(username, 5, 15, "username");
    if (/[^a-zA-Z0-9_-]/.test(username))
        throw "username can only contain letters, numbers, underscores, and dashes";

    return username;
}

export function checkPassword(password) {
    password = validateNonEmptyString(password, "password");
    validateStringLength(password, 8, 100, "password");
    if (!/[0-9]/.test(password))
        throw "password must contain at least one number";
    if (!/[a-zA-Z]/.test(password))
        throw "password must contain at least one letter";

    return password;
}

export function checkEmail(email) {
    email = validateNonEmptyString(email, "email");
    if (!validator.isEmail(email)) throw "email must be a valid email format";
    return email;
}

export function fail(status, code, message, fields = {}) {
    // TODO: Throw an error with status, code, message and fields.
}
export function oid(value) {
    // TODO: Validate a 24-character hex ID and return an ObjectId.
}
export function fieldsOnly(body, allowed) {
    // TODO: Reject unknown fields.
}
export function text(body, name, max, required = true) {
    // TODO: Check text length and trim spaces. Do not trim passwords.
}
