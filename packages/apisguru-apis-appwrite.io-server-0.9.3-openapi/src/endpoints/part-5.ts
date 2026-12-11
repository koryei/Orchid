import type { Row } from "./types";

/** Teams and Users operations. */
export const PART_5: readonly Row[] = [
  ["GET", "/teams", "teamsList"],
  ["POST", "/teams", "teamsCreate"],
  ["DELETE", "/teams/{teamId}", "teamsDelete"],
  ["GET", "/teams/{teamId}", "teamsGet"],
  ["PUT", "/teams/{teamId}", "teamsUpdate"],
  ["GET", "/teams/{teamId}/memberships", "teamsGetMemberships"],
  ["POST", "/teams/{teamId}/memberships", "teamsCreateMembership"],
  ["DELETE", "/teams/{teamId}/memberships/{membershipId}", "teamsDeleteMembership"],
  ["PATCH", "/teams/{teamId}/memberships/{membershipId}", "teamsUpdateMembershipRoles"],
  ["PATCH", "/teams/{teamId}/memberships/{membershipId}/status", "teamsUpdateMembershipStatus"],
  ["GET", "/users", "usersList"],
  ["POST", "/users", "usersCreate"],
  ["DELETE", "/users/{userId}", "usersDelete"],
  ["GET", "/users/{userId}", "usersGet"],
  ["GET", "/users/{userId}/logs", "usersGetLogs"],
  ["GET", "/users/{userId}/prefs", "usersGetPrefs"],
  ["PATCH", "/users/{userId}/prefs", "usersUpdatePrefs"],
  ["DELETE", "/users/{userId}/sessions", "usersDeleteSessions"],
  ["GET", "/users/{userId}/sessions", "usersGetSessions"],
  ["DELETE", "/users/{userId}/sessions/{sessionId}", "usersDeleteSession"],
  ["PATCH", "/users/{userId}/status", "usersUpdateStatus"],
  ["PATCH", "/users/{userId}/verification", "usersUpdateVerification"],
];
