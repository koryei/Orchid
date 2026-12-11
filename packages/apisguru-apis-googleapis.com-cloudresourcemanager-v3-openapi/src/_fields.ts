/** Call fields that never become query parameters. */
export const CALL_FIELDS = new Set(["body", "options", "signal"]);
