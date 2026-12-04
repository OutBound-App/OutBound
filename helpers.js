// Shared validation and error helpers.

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
