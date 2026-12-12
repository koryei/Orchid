/**
 * Hardened client that validates every input before a request is built.
 */
export {
  SafeOrchidClient,
  assertSafeBaseUrl,
  createSafeClient,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/safe-client";
