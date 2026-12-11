/**
 * Compact route table of the Google Calendar API v3.
 *
 * Every OpenAPI operation is one short row, `OPERATION_ID METHOD PATH`, with a
 * trailing `*` marking operations that accept a JSON request body. The SDK
 * client, the MCP server and the endpoint manifest are all derived from it, so
 * endpoint parity cannot drift and the bundle stays small.
 */

/** One parsed route table row. */
export interface Route {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  /** True when the operation accepts a JSON request body. */
  readonly body: boolean;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Single source of truth for the API surface: one compact row per OpenAPI
 * operation, in document order.
 */
export const ROUTES: readonly string[] = [
  "calendarsInsert POST /calendars*",
  "calendarsDelete DELETE /calendars/{calendarId}",
  "calendarsGet GET /calendars/{calendarId}",
  "calendarsPatch PATCH /calendars/{calendarId}*",
  "calendarsUpdate PUT /calendars/{calendarId}*",
  "aclList GET /calendars/{calendarId}/acl",
  "aclInsert POST /calendars/{calendarId}/acl*",
  "aclWatch POST /calendars/{calendarId}/acl/watch*",
  "aclDelete DELETE /calendars/{calendarId}/acl/{ruleId}",
  "aclGet GET /calendars/{calendarId}/acl/{ruleId}",
  "aclPatch PATCH /calendars/{calendarId}/acl/{ruleId}*",
  "aclUpdate PUT /calendars/{calendarId}/acl/{ruleId}*",
  "calendarsClear POST /calendars/{calendarId}/clear",
  "eventsList GET /calendars/{calendarId}/events",
  "eventsInsert POST /calendars/{calendarId}/events*",
  "eventsImport POST /calendars/{calendarId}/events/import*",
  "eventsQuickAdd POST /calendars/{calendarId}/events/quickAdd",
  "eventsWatch POST /calendars/{calendarId}/events/watch*",
  "eventsDelete DELETE /calendars/{calendarId}/events/{eventId}",
  "eventsGet GET /calendars/{calendarId}/events/{eventId}",
  "eventsPatch PATCH /calendars/{calendarId}/events/{eventId}*",
  "eventsUpdate PUT /calendars/{calendarId}/events/{eventId}*",
  "eventsInstances GET /calendars/{calendarId}/events/{eventId}/instances",
  "eventsMove POST /calendars/{calendarId}/events/{eventId}/move",
  "channelsStop POST /channels/stop*",
  "colorsGet GET /colors",
  "freebusyQuery POST /freeBusy*",
  "calendarListList GET /users/me/calendarList",
  "calendarListInsert POST /users/me/calendarList*",
  "calendarListWatch POST /users/me/calendarList/watch*",
  "calendarListDelete DELETE /users/me/calendarList/{calendarId}",
  "calendarListGet GET /users/me/calendarList/{calendarId}",
  "calendarListPatch PATCH /users/me/calendarList/{calendarId}*",
  "calendarListUpdate PUT /users/me/calendarList/{calendarId}*",
  "settingsList GET /users/me/settings",
  "settingsWatch POST /users/me/settings/watch*",
  "settingsGet GET /users/me/settings/{setting}",
];

/** Matches one `{name}` path parameter placeholder. */
export const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/** Parse the compact route table into structured rows. */
export function parseRoutes(rows: readonly string[]): readonly Route[] {
  return rows.map((row) => {
    const [operationId = "", method = "GET", rawPath = "/"] = row.split(" ");
    const body = rawPath.endsWith("*");
    return { operationId, method, path: body ? rawPath.slice(0, -1) : rawPath, body };
  });
}

/** The full parsed API surface, in document order. */
export const ROUTE_TABLE: readonly Route[] = parseRoutes(ROUTES);

/** Routes keyed by operation id. */
export const ROUTE_BY_ID: Readonly<Record<string, Route>> = Object.fromEntries(
  ROUTE_TABLE.map((route) => [route.operationId, route])
);

/** Every operation id, in table order. */
export const OPERATION_IDS: readonly string[] = ROUTE_TABLE.map((route) => route.operationId);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.operationId,
}));

/** Path parameter names of a route template, in order. */
export function pathParams(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

/**
 * Parameter keys carried in the JSON request body rather than the query
 * string. Every other parameter is forwarded as a query parameter.
 */
export const BODY_KEYS: readonly string[] = [
  "calendar",
  "aclRule",
  "channel",
  "event",
  "freeBusyRequest",
  "calendarListEntry",
];

/** Query parameter name of a parameter key (`oauthToken` is `oauth_token`). */
export function queryName(key: string): string {
  return key === "oauthToken" ? "oauth_token" : key;
}
