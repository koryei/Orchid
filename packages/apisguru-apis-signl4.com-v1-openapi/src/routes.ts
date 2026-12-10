/**
 * Route table for the SIGNL4 API (`apisguru-apis-signl4.com-v1-openapi`).
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is listed exactly once,
 * together with a short human summary used by the SDK manifest and the
 * semantic MCP tool catalogue.
 */

/** A single OpenAPI operation: `[method, path, summary]`. */
export const ROUTES = [
  ["POST", "/alerts", "Trigger a new alert for the team; all members on duty are notified."],
  ["POST", "/alerts/acknowledgeAll", "Acknowledge all visible alerts for a user."],
  ["POST", "/alerts/acknowledgeMultiple", "Acknowledge the given alerts."],
  ["POST", "/alerts/closeAll", "Close all acknowledged alerts of the team."],
  ["POST", "/alerts/closeMultiple", "Close the given alerts."],
  ["POST", "/alerts/paged", "List alerts matching a filter, page by page."],
  ["GET", "/alerts/report", "Alert volume and response report for the team or a user."],
  ["POST", "/alerts/undoAcknowledgeMultiple", "Queue the undo of multiple acknowledgements."],
  ["POST", "/alerts/undoCloseMultiple", "Withdraw the closure of multiple alerts."],
  ["GET", "/alerts/{alertId}", "Get one alert by id."],
  ["POST", "/alerts/{alertId}/acknowledge", "Acknowledge a single alert."],
  ["POST", "/alerts/{alertId}/annotate", "Annotate an alert."],
  ["GET", "/alerts/{alertId}/annotations", "List the annotations of an alert."],
  ["GET", "/alerts/{alertId}/attachments", "List the attachments of an alert."],
  ["GET", "/alerts/{alertId}/attachments/{attachmentId}", "Download one attachment image of an alert."],
  ["POST", "/alerts/{alertId}/close", "Close a single alert."],
  ["GET", "/alerts/{alertId}/notifications", "List the notifications sent for an alert."],
  ["GET", "/alerts/{alertId}/overview", "Get the overview of an alert including its delivery status."],
  ["POST", "/alerts/{alertId}/undoAcknowledge", "Undo the acknowledgement of an alert."],
  ["POST", "/alerts/{alertId}/undoClose", "Undo the closure of an alert."],
  ["GET", "/categories/images", "List the available alert category image names."],
  ["GET", "/categories/{teamId}", "List the categories of a team."],
  ["POST", "/categories/{teamId}", "Create a category in a team."],
  ["GET", "/categories/{teamId}/metrics", "Metrics for every category of a team."],
  ["DELETE", "/categories/{teamId}/{categoryId}", "Delete a category."],
  ["GET", "/categories/{teamId}/{categoryId}", "Get one category."],
  ["PUT", "/categories/{teamId}/{categoryId}", "Update a category."],
  ["GET", "/categories/{teamId}/{categoryId}/metrics", "Metrics for one category."],
  ["GET", "/categories/{teamId}/{categoryId}/subscriptions", "List the subscriptions of a category."],
  ["POST", "/categories/{teamId}/{categoryId}/subscriptions", "Replace the subscriptions of a category."],
  ["POST", "/events/paged", "List events matching a filter, page by page."],
  ["GET", "/events/{eventId}/overview", "Get the overview of an event."],
  ["GET", "/events/{eventId}/parameters", "List the parameters of an event."],
  ["GET", "/prepaid/balance", "Current prepaid balance."],
  ["GET", "/prepaid/settings", "Current prepaid settings."],
  ["PUT", "/prepaid/settings", "Update the prepaid settings."],
  ["GET", "/prepaid/transactions", "List the prepaid transactions."],
  ["GET", "/scripts/instances", "List the script instances of the subscription."],
  ["POST", "/scripts/instances", "Create or update a script instance."],
  ["DELETE", "/scripts/instances/{instanceId}", "Delete a script instance."],
  ["GET", "/scripts/instances/{instanceId}", "Get a script instance including its runtime status."],
  ["PUT", "/scripts/instances/{instanceId}", "Update the configuration of a script instance."],
  ["PUT", "/scripts/instances/{instanceId}/data", "Update the custom data of a script instance."],
  ["POST", "/scripts/instances/{instanceId}/disable", "Disable a script instance."],
  ["POST", "/scripts/instances/{instanceId}/enable", "Enable a script instance."],
  ["GET", "/scripts/inventory", "List the available inventory scripts."],
  ["GET", "/scripts/inventory/parsed", "List the inventory scripts with parsed metadata."],
  ["GET", "/scripts/inventory/parsed/{scriptId}", "Get one inventory script by id."],
  ["GET", "/subscriptions", "List the subscriptions of the account."],
  ["GET", "/subscriptions/{subscriptionId}", "Get one subscription."],
  ["GET", "/subscriptions/{subscriptionId}/channelPrices", "Channel prices of a subscription."],
  ["GET", "/subscriptions/{subscriptionId}/features", "Features of a subscription."],
  ["GET", "/subscriptions/{subscriptionId}/prepaidBalance", "Prepaid balance of a subscription."],
  ["GET", "/subscriptions/{subscriptionId}/prepaidSettings", "Prepaid settings of a subscription."],
  ["PUT", "/subscriptions/{subscriptionId}/prepaidSettings", "Update the prepaid settings of a subscription."],
  ["GET", "/subscriptions/{subscriptionId}/prepaidTransactions", "Prepaid transactions of a subscription."],
  ["PUT", "/subscriptions/{subscriptionId}/profile", "Update the profile of a subscription."],
  ["GET", "/subscriptions/{subscriptionId}/teams", "List the teams of a subscription."],
  ["GET", "/subscriptions/{subscriptionId}/userLicenses", "User licenses of a subscription."],
  ["GET", "/teams", "List all teams."],
  ["GET", "/teams/{teamId}", "Get one team."],
  ["GET", "/teams/{teamId}/alertReports", "List the downloadable alert reports of a team."],
  ["GET", "/teams/{teamId}/alertReports/{fileName}", "Download one alert report file."],
  ["GET", "/teams/{teamId}/alertSettings", "Get the alert settings of a team."],
  ["POST", "/teams/{teamId}/alertSettings", "Set the alert settings of a team."],
  ["GET", "/teams/{teamId}/dutyReports", "List the downloadable duty reports of a team."],
  ["GET", "/teams/{teamId}/dutyReports/{fileName}", "Download one duty report file."],
  ["GET", "/teams/{teamId}/dutysummary", "Duty assistant summary for a team."],
  ["GET", "/teams/{teamId}/eventSources", "List the event sources of a team."],
  ["GET", "/teams/{teamId}/memberships", "List the members and invitations of a team."],
  ["POST", "/teams/{teamId}/memberships", "Invite users to a team."],
  ["POST", "/teams/{teamId}/memberships/resendInviteMail", "Resend an invitation email."],
  ["DELETE", "/teams/{teamId}/memberships/{userId}", "Remove a user or invitation from a team."],
  ["PUT", "/teams/{teamId}/memberships/{userId}", "Update the membership of a user."],
  ["PUT", "/teams/{teamId}/profile", "Update the profile of a team."],
  ["GET", "/teams/{teamId}/schedules", "List the duty schedules of a team."],
  ["POST", "/teams/{teamId}/schedules", "Create or update a duty schedule."],
  ["POST", "/teams/{teamId}/schedules/deleteRange", "Delete duty schedules in a date range."],
  ["POST", "/teams/{teamId}/schedules/multiple", "Save multiple duty schedules at once."],
  ["DELETE", "/teams/{teamId}/schedules/{dutyId}", "Delete one duty."],
  ["GET", "/teams/{teamId}/schedules/{scheduleId}", "Get one duty schedule."],
  ["GET", "/teams/{teamId}/setupProgress", "Setup progress of a team."],
  ["GET", "/users", "List the users of the team."],
  ["GET", "/users/{userId}", "Get one user by id, email address or 'Me'."],
  ["PUT", "/users/{userId}/changePassword", "Change the password of a user."],
  ["POST", "/users/{userId}/checkPermissions", "Check whether a user holds the given permissions."],
  ["GET", "/users/{userId}/dutyStatus", "Duty status of a user."],
  ["GET", "/users/{userId}/image", "Get the profile image of a user."],
  ["POST", "/users/{userId}/image", "Upload a profile image for a user."],
  ["PUT", "/users/{userId}/profile", "Update the profile of a user."],
  ["POST", "/users/{userId}/punchIn", "Punch a user in to duty."],
  ["POST", "/users/{userId}/punchInAsManager", "Punch a user in to duty as manager."],
  ["POST", "/users/{userId}/punchOut", "Punch a user out of duty."],
  ["GET", "/users/{userId}/setupProgress", "Setup progress of a user."],
  ["GET", "/webhooks", "List the outbound webhooks."],
  ["POST", "/webhooks", "Create an outbound webhook."],
  ["DELETE", "/webhooks/{webhookId}", "Delete a webhook."],
  ["GET", "/webhooks/{webhookId}", "Get one webhook."],
  ["PUT", "/webhooks/{webhookId}", "Update a webhook."],
  ["POST", "/webhooks/{webhookId}/disable", "Disable a webhook."],
  ["POST", "/webhooks/{webhookId}/enable", "Enable a webhook."],
] as const;

/** One entry of {@link ROUTES}. */
export type Route = (typeof ROUTES)[number];

/** HTTP methods used by the SIGNL4 API. */
export type HttpMethod = Route[0];

/** Every path template of the SIGNL4 API. */
export type RoutePath = Route[1];

type SegmentId<S extends string> = S extends `{${infer Name}}` ? Capitalize<Name> : Capitalize<S>;

type PathId<P extends string> = P extends `${infer Head}/${infer Rest}`
  ? `${SegmentId<Head>}${PathId<Rest>}`
  : SegmentId<P>;

type OpId<R> = R extends readonly [infer M extends string, infer P extends string, string]
  ? `${Lowercase<M>}${PathId<P>}`
  : never;

/** Literal union of every operation id, e.g. `postAlertsAlertIdAcknowledge`. */
export type OperationId = OpId<Route>;

function segmentId(segment: string): string {
  const name = segment.startsWith("{") && segment.endsWith("}") ? segment.slice(1, -1) : segment;
  if (name.length === 0) {
    return "";
  }
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Derive the stable operation id for a method/path pair. */
export function toOperationId(method: string, path: string): string {
  const suffix = path
    .split("/")
    .filter((segment) => segment.length > 0)
    .map(segmentId)
    .join("");
  return `${method.toLowerCase()}${suffix}`;
}

/** Names of the `{param}` placeholders of a path template, in order. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
}

/** Operation id of a {@link Route} tuple, typed as {@link OperationId}. */
export function operationIdOf<R extends Route>(route: R): OpId<R> {
  return toOperationId(route[0], route[1]) as OpId<R>;
}
