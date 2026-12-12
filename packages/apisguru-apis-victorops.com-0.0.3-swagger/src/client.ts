/**
 * Zero-dependency TypeScript SDK for the VictorOps Public API
 * (`apisguru-apis-victorops.com-0.0.3-swagger`).
 *
 * The 72 OpenAPI operations are described by one compact table of short rows.
 * {@link SDK_ROUTES} carries the metadata, {@link SDK_ENDPOINTS} is the plain
 * endpoint manifest, and the runtime lives in `./http`.
 *
 * Hardened against hostile input: origin pinning (SSRF), dot-segment path
 * traversal, prototype pollution, CRLF/header injection, oversized or deeply
 * nested payloads, concurrent token refresh races and secret leakage in errors.
 */
import { install, params, type Route } from "./http";

export * from "./http";
export { createClient } from "./patch";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One OpenAPI operation plus the metadata needed to build MCP tools. */
export interface RouteDescriptor extends EndpointSpec, Route {
  /** Path parameter names, in path order. */
  readonly pathParams: readonly string[];
}

/** Route rows: `METHOD path operationId [flags]`, one row per OpenAPI operation. */
const ROWS = [
  "GET /api-public/v1/alerts/{uuid} getAlert",
  "GET /api-public/v1/incidents getIncidents",
  "POST /api-public/v1/incidents createIncident b",
  "PATCH /api-public/v1/incidents/ack ackIncidents b",
  "PATCH /api-public/v1/incidents/byUser/ack ackIncidentsByUser b",
  "PATCH /api-public/v1/incidents/byUser/resolve resolveIncidentsByUser b",
  "POST /api-public/v1/incidents/reroute rerouteIncidents b",
  "PATCH /api-public/v1/incidents/resolve resolveIncidents b",
  "GET /api-public/v1/maintenancemode getMaintenanceMode",
  "POST /api-public/v1/maintenancemode/start startMaintenanceMode b",
  "PUT /api-public/v1/maintenancemode/{maintenancemodeid}/end endMaintenanceMode",
  "GET /api-public/v1/oncall/current getOnCallUsers",
  "GET /api-public/v1/org/routing-keys listRoutingKeys",
  "GET /api-public/v1/overrides listOverrides",
  "POST /api-public/v1/overrides createOverride b",
  "DELETE /api-public/v1/overrides/{publicId} deleteOverride",
  "GET /api-public/v1/overrides/{publicId} getOverride",
  "GET /api-public/v1/overrides/{publicId}/assignments listOverrideAssignments",
  "DELETE /api-public/v1/overrides/{publicId}/assignments/{policySlug} deleteOverrideAssignment",
  "GET /api-public/v1/overrides/{publicId}/assignments/{policySlug} getOverrideAssignment",
  "PUT /api-public/v1/overrides/{publicId}/assignments/{policySlug} updateOverrideAssignment b",
  "GET /api-public/v1/policies getEscalationPolicies",
  "GET /api-public/v1/policies/types/contacts getContactTypes",
  "GET /api-public/v1/policies/types/notifications getNotificationTypes",
  "GET /api-public/v1/policies/types/timeouts getTimeoutTypes",
  "PATCH /api-public/v1/policies/{policy}/oncall/user takeOnCallForPolicy b",
  "GET /api-public/v1/profile/{username}/policies getUserPagingPolicy",
  "POST /api-public/v1/profile/{username}/policies createPagingPolicyStep b",
  "GET /api-public/v1/profile/{username}/policies/{step} getPagingPolicyStep",
  "POST /api-public/v1/profile/{username}/policies/{step} createPagingPolicyStepRule b",
  "PUT /api-public/v1/profile/{username}/policies/{step} updatePagingPolicyStep b",
  "DELETE /api-public/v1/profile/{username}/policies/{step}/{rule} deletePagingPolicyStepRule",
  "GET /api-public/v1/profile/{username}/policies/{step}/{rule} getPagingPolicyStepRule",
  "PUT /api-public/v1/profile/{username}/policies/{step}/{rule} updatePagingPolicyStepRule b",
  "GET /api-public/v1/team listTeams",
  "POST /api-public/v1/team addTeam b",
  "DELETE /api-public/v1/team/{team} removeTeam",
  "GET /api-public/v1/team/{team} getTeam",
  "PUT /api-public/v1/team/{team} updateTeam b",
  "GET /api-public/v1/team/{team}/admins getTeamAdmins",
  "GET /api-public/v1/team/{team}/members listTeamMembers",
  "POST /api-public/v1/team/{team}/members addTeamMember b",
  "DELETE /api-public/v1/team/{team}/members/{user} removeTeamMember b",
  "GET /api-public/v1/team/{team}/oncall/schedule getTeamOnCallSchedule q",
  "PATCH /api-public/v1/team/{team}/oncall/user takeOnCallForTeam b",
  "GET /api-public/v1/team/{team}/policies getTeamPolicies",
  "GET /api-public/v1/user listUsers",
  "POST /api-public/v1/user addUser b",
  "DELETE /api-public/v1/user/{user} removeUser b",
  "GET /api-public/v1/user/{user} getUser",
  "PUT /api-public/v1/user/{user} updateUser b",
  "GET /api-public/v1/user/{user}/contact-methods getContactMethods",
  "GET /api-public/v1/user/{user}/contact-methods/devices getContactDevices",
  "DELETE /api-public/v1/user/{user}/contact-methods/devices/{contactId} deleteContactDevice",
  "GET /api-public/v1/user/{user}/contact-methods/devices/{contactId} getContactDevice",
  "PUT /api-public/v1/user/{user}/contact-methods/devices/{contactId} updateContactDevice b",
  "GET /api-public/v1/user/{user}/contact-methods/emails getContactEmails",
  "POST /api-public/v1/user/{user}/contact-methods/emails createContactEmail b",
  "DELETE /api-public/v1/user/{user}/contact-methods/emails/{contactId} deleteContactEmail",
  "GET /api-public/v1/user/{user}/contact-methods/emails/{contactId} getContactEmail",
  "GET /api-public/v1/user/{user}/contact-methods/phones getContactPhones",
  "POST /api-public/v1/user/{user}/contact-methods/phones createContactPhone b",
  "DELETE /api-public/v1/user/{user}/contact-methods/phones/{contactId} deleteContactPhone",
  "GET /api-public/v1/user/{user}/contact-methods/phones/{contactId} getContactPhone",
  "GET /api-public/v1/user/{user}/oncall/schedule getUserOnCallSchedule q",
  "GET /api-public/v1/user/{user}/policies getUserPolicies",
  "GET /api-public/v1/user/{user}/teams getUserTeams",
  "GET /api-public/v2/team/{team}/oncall/schedule getTeamOnCallScheduleV2 q",
  "GET /api-public/v2/user/{user}/oncall/schedule getUserOnCallScheduleV2 q",
  "GET /api-reporting/v1/incidents searchIncidents q",
  "GET /api-reporting/v1/team/{team}/oncall/log getTeamShiftChanges q",
  "GET /api-reporting/v2/incidents searchIncidentsV2 q",
];

/** Route table with parameter metadata (100% of the OpenAPI operations). */
export const SDK_ROUTES: readonly RouteDescriptor[] = ROWS.map((r) => {
  const [method = "", path = "", operationId = "", flags = ""] = r.split(" ");
  return {
    method,
    path,
    operationId,
    pathParams: params(path),
    hasBody: flags.includes("b"),
    hasQuery: flags.includes("q"),
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SDK_ROUTES;

install(SDK_ROUTES);
