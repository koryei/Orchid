/**
 * Smallest edit: header validation happens per request (in `send`) so that a
 * client can be constructed with hostile headers and still refuse them before
 * any network call.
 */
export {};
