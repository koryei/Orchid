/**
 * Route table of the IP Messaging OpenAPI document.
 *
 * One line is one operation, `METHOD path operationId`. Paths share long
 * prefixes and the rows sit next to each other, so the table compresses far
 * better than 54 separate object literals and every derived structure (SDK
 * methods, `SDK_ENDPOINTS`, MCP tools) is generated from it.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation of the API, one row per line. */
export const ROUTE_TABLE = `GET /v2/Credentials ListCredential
POST /v2/Credentials CreateCredential
DELETE /v2/Credentials/{Sid} DeleteCredential
GET /v2/Credentials/{Sid} FetchCredential
POST /v2/Credentials/{Sid} UpdateCredential
GET /v2/Services ListService
POST /v2/Services CreateService
GET /v2/Services/{ServiceSid}/Bindings ListBinding
DELETE /v2/Services/{ServiceSid}/Bindings/{Sid} DeleteBinding
GET /v2/Services/{ServiceSid}/Bindings/{Sid} FetchBinding
GET /v2/Services/{ServiceSid}/Channels ListChannel
POST /v2/Services/{ServiceSid}/Channels CreateChannel
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites ListInvite
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites CreateInvite
DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid} DeleteInvite
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid} FetchInvite
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members ListMember
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members CreateMember
DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid} DeleteMember
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid} FetchMember
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid} UpdateMember
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages ListMessage
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages CreateMessage
DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid} DeleteMessage
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid} FetchMessage
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid} UpdateMessage
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks ListChannelWebhook
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks CreateChannelWebhook
DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid} DeleteChannelWebhook
GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid} FetchChannelWebhook
POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid} UpdateChannelWebhook
DELETE /v2/Services/{ServiceSid}/Channels/{Sid} DeleteChannel
GET /v2/Services/{ServiceSid}/Channels/{Sid} FetchChannel
POST /v2/Services/{ServiceSid}/Channels/{Sid} UpdateChannel
GET /v2/Services/{ServiceSid}/Roles ListRole
POST /v2/Services/{ServiceSid}/Roles CreateRole
DELETE /v2/Services/{ServiceSid}/Roles/{Sid} DeleteRole
GET /v2/Services/{ServiceSid}/Roles/{Sid} FetchRole
POST /v2/Services/{ServiceSid}/Roles/{Sid} UpdateRole
GET /v2/Services/{ServiceSid}/Users ListUser
POST /v2/Services/{ServiceSid}/Users CreateUser
DELETE /v2/Services/{ServiceSid}/Users/{Sid} DeleteUser
GET /v2/Services/{ServiceSid}/Users/{Sid} FetchUser
POST /v2/Services/{ServiceSid}/Users/{Sid} UpdateUser
GET /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings ListUserBinding
DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid} DeleteUserBinding
GET /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid} FetchUserBinding
GET /v2/Services/{ServiceSid}/Users/{UserSid}/Channels ListUserChannel
DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid} DeleteUserChannel
GET /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid} FetchUserChannel
POST /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid} UpdateUserChannel
DELETE /v2/Services/{Sid} DeleteService
GET /v2/Services/{Sid} FetchService
POST /v2/Services/{Sid} UpdateService`;

/** Parsed operations, in route-table order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").map((row) => {
  const [method, path, operationId] = row.split(" ") as [string, string, string];
  return { method, path, operationId };
});

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** `ListCredential` becomes the SDK method name `listCredentials`. */
export function methodName(operationId: string): string {
  const base = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  return operationId.startsWith("List") ? `${base}s` : base;
}
