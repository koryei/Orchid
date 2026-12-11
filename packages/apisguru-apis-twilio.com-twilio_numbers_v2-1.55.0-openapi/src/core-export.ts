/**
 * Public re-export of the hostile-input guards that consumers of the SDK are
 * expected to use directly (origin validation and credential redaction).
 */
export { parseBaseUrl, redactUrl } from "./security";
