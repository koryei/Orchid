import type { Row } from "./types";

/** Account and Avatars operations. */
export const PART_1: readonly Row[] = [
  ["DELETE", "/account", "accountDelete"],
  ["GET", "/account", "accountGet"],
  ["PATCH", "/account/email", "accountUpdateEmail"],
  ["GET", "/account/logs", "accountGetLogs"],
  ["PATCH", "/account/name", "accountUpdateName"],
  ["PATCH", "/account/password", "accountUpdatePassword"],
  ["GET", "/account/prefs", "accountGetPrefs"],
  ["PATCH", "/account/prefs", "accountUpdatePrefs"],
  ["POST", "/account/recovery", "accountCreateRecovery"],
  ["PUT", "/account/recovery", "accountUpdateRecovery"],
  ["DELETE", "/account/sessions", "accountDeleteSessions"],
  ["GET", "/account/sessions", "accountGetSessions"],
  ["DELETE", "/account/sessions/{sessionId}", "accountDeleteSession"],
  ["GET", "/account/sessions/{sessionId}", "accountGetSession"],
  ["POST", "/account/verification", "accountCreateVerification"],
  ["PUT", "/account/verification", "accountUpdateVerification"],
  ["GET", "/avatars/browsers/{code}", "avatarsGetBrowser"],
  ["GET", "/avatars/credit-cards/{code}", "avatarsGetCreditCard"],
  ["GET", "/avatars/favicon", "avatarsGetFavicon"],
  ["GET", "/avatars/flags/{code}", "avatarsGetFlag"],
  ["GET", "/avatars/image", "avatarsGetImage"],
  ["GET", "/avatars/initials", "avatarsGetInitials"],
  ["GET", "/avatars/qr", "avatarsGetQR"],
];
