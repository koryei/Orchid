/** A route row: HTTP verb, path template and OpenAPI operation id. */
export type Route = readonly [string, string, string];

/** Operations whose POST carries no JSON body. */
export const BODYLESS = " addAppChannelUser addAppUserToRule runRuleForAppUser authenticateAppUserForChannel ";

/** Operations implemented by hand because they take a structured params object. */
export const CUSTOM = " runRuleGroup runApp ";

/**
 * Every operation of the Ritc OpenAPI document as
 * `[method, path template, operationId]`, in document order.
 *
 * The operation methods of the SDK client are generated from this table, so a
 * path template and its operation id are stored exactly once.
 */
export const ROUTES = [
  ["GET", "/actions", "listActions"],
  ["POST", "/actions", "addAction"],
  ["DELETE", "/actions/{action_id}", "removeAction"],
  ["GET", "/actions/{action_id}", "getAction"],
  ["PATCH", "/actions/{action_id}", "updateAction"],
  ["GET", "/admin", "admin"],
  ["POST", "/admin/log", "logInRitc"],
  ["GET", "/admin/ping", "pingRitc"],
  ["GET", "/apps", "listApps"],
  ["POST", "/apps", "addApp"],
  ["GET", "/apps/channels/users", "listAppChannels"],
  ["GET", "/apps/channels/{channel_id}/users", "listAppChannelUsers"],
  ["GET", "/apps/channels/{channel_id}/users/{user_id}", "getAppChannelUser"],
  ["POST", "/apps/channels/{channel_id}/users/{user_id}", "addAppChannelUser"],
  ["GET", "/apps/ext/api/credentials", "listChannelExternalCredentials"],
  ["POST", "/apps/ext/api/credentials", "addChannelExternalCredentials"],
  ["DELETE", "/apps/ext/api/credentials/{channel_id}", "removeChannelExternalCredentials"],
  ["GET", "/apps/ext/api/credentials/{channel_id}", "getChannelExternalCredentials"],
  ["PATCH", "/apps/ext/api/credentials/{channel_id}", "updateChannelExternalCredentials"],
  ["POST", "/apps/rulegroup/run/{rule_id_list}", "runRuleGroup"],
  ["POST", "/apps/rules/run", "runApp"],
  ["DELETE", "/apps/{app_id}", "removeApp"],
  ["GET", "/apps/{app_id}", "getApp"],
  ["PATCH", "/apps/{app_id}", "updateApp"],
  ["GET", "/channels", "listChannels"],
  ["POST", "/channels", "addChannel"],
  ["GET", "/channels/anonymous", "listAnonymousChannels"],
  ["DELETE", "/channels/{channel_id}", "removeChannel"],
  ["GET", "/channels/{channel_id}", "getChannel"],
  ["PATCH", "/channels/{channel_id}", "updateChannel"],
  ["GET", "/channels/{channel_id}/functions", "listChannelFunctions"],
  ["POST", "/channels/{channel_id}/functions", "addChannelFunction"],
  ["GET", "/channels/{channel_id}/functions/{function_id}", "getChannelFunction"],
  ["POST", "/orgs", "addOrganization"],
  ["GET", "/orgs/me", "getMyOrganization"],
  ["GET", "/rules", "listRules"],
  ["POST", "/rules", "addRule"],
  ["DELETE", "/rules/{rule_id}", "removeRule"],
  ["GET", "/rules/{rule_id}", "getRule"],
  ["PATCH", "/rules/{rule_id}", "updateRule"],
  ["POST", "/rules/{rule_id}/run", "runRule"],
  ["GET", "/triggers", "listTriggers"],
  ["POST", "/triggers", "addTrigger"],
  ["DELETE", "/triggers/{trigger_id}", "removeTrigger"],
  ["GET", "/triggers/{trigger_id}", "getTrigger"],
  ["PATCH", "/triggers/{trigger_id}", "updateTrigger"],
  ["GET", "/users", "listAppUsers"],
  ["POST", "/users", "addAppUser"],
  ["GET", "/users/admin", "listAdminUsers"],
  ["POST", "/users/admin", "addAdminUser"],
  ["DELETE", "/users/admin/{user_id}", "removeAdminUser"],
  ["GET", "/users/admin/{user_id}", "getAdminUser"],
  ["PATCH", "/users/admin/{user_id}", "updateAdminUser"],
  ["POST", "/users/authenticate/{user_id}/channel/{channel_id}", "authenticateAppUserForChannel"],
  ["DELETE", "/users/{user_id}", "removeAppUser"],
  ["GET", "/users/{user_id}", "getAppUser"],
  ["PATCH", "/users/{user_id}", "updateAppUser"],
  ["GET", "/users/{user_id}/channels", "listAppUserChannels"],
  ["POST", "/users/{user_id}/channels", "addAppUserToChannel"],
  ["DELETE", "/users/{user_id}/channels/{channel_id}", "removeAppUserFromChannel"],
  ["GET", "/users/{user_id}/channels/{channel_id}", "getAppUserChannel"],
  ["GET", "/users/{user_id}/rules", "listAppUserRules"],
  ["DELETE", "/users/{user_id}/rules/{rule_id}", "removeAppUserFromRule"],
  ["GET", "/users/{user_id}/rules/{rule_id}", "getAppUserRule"],
  ["POST", "/users/{user_id}/rules/{rule_id}", "addAppUserToRule"],
  ["POST", "/users/{user_id}/rules/{rule_id}/run", "runRuleForAppUser"],
] as const satisfies readonly Route[];

/** Operation ids of {@link ROUTES} as a union of string literals. */
export type OperationId = (typeof ROUTES)[number][2];

/** Operation ids implemented by hand instead of being generated. */
export type CustomOperationId = "runRuleGroup" | "runApp";

/** Operation ids generated from {@link ROUTES}. */
export type GeneratedOperationId = Exclude<OperationId, CustomOperationId>;
