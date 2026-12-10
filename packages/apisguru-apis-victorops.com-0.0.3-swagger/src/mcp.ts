import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the VictorOps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-victorops.com-0.0.3-swagger";
const SERVER_VERSION = "0.0.3";

const jsonBody = z.record(z.unknown()).describe("JSON request body as defined by the OpenAPI schema");

function objectSchema<S extends z.ZodRawShape>(shape: S) {
  return z.object(shape).strict();
}

function withBody<S extends z.ZodRawShape>(shape: S) {
  return z.object({ ...shape, body: jsonBody }).strict();
}

const emptySchema = objectSchema({});
const uuidSchema = objectSchema({ uuid: z.string().min(1).describe("The VictorOps uuid of the alert") });
const publicIdSchema = objectSchema({ publicId: z.string().min(1).describe("The publicId of the scheduled override") });
const assignmentSchema = objectSchema({
  publicId: z.string().min(1).describe("The publicId of the scheduled override"),
  policySlug: z.string().min(1).describe("The policySlug of the assignment"),
});
const policySchema = objectSchema({ policy: z.string().min(1).describe("The VictorOps policy 'slug'") });
const usernameSchema = objectSchema({ username: z.string().min(1).describe("The VictorOps username") });
const stepSchema = objectSchema({
  username: z.string().min(1).describe("The VictorOps username"),
  step: z.number().int().describe("Paging policy step"),
});
const ruleSchema = objectSchema({
  username: z.string().min(1).describe("The VictorOps username"),
  step: z.number().int().describe("Paging policy step"),
  rule: z.number().int().describe("Rule for a paging policy step"),
});
const teamSchema = objectSchema({ team: z.string().min(1).describe("The VictorOps team 'slug'") });
const teamMemberSchema = objectSchema({
  team: z.string().min(1).describe("The VictorOps team 'slug'"),
  user: z.string().min(1).describe("The team member username"),
});
const userSchema = objectSchema({ user: z.string().min(1).describe("The VictorOps user ID") });
const contactSchema = objectSchema({
  user: z.string().min(1).describe("The VictorOps user ID"),
  contactId: z.string().min(1).describe("The unique contact identifier"),
});

const scheduleShape = {
  daysForward: z.number().min(0).max(30).optional().describe("Days to include in returned schedule (30 max)"),
  daysSkip: z.number().min(0).max(90).optional().describe("Days to skip before computing the schedule (90 max)"),
  step: z.number().min(0).max(3).optional().describe("Step of escalation policy (3 max)"),
};
const teamScheduleSchema = objectSchema({
  team: z.string().min(1).describe("The VictorOps team 'slug'"),
  ...scheduleShape,
});
const userScheduleSchema = objectSchema({
  user: z.string().min(1).describe("The VictorOps user ID"),
  ...scheduleShape,
});

const reportingShape = {
  offset: z.number().optional().describe("The offset within the set of matching incidents"),
  limit: z.number().max(100).optional().describe("The maximum number of matching incidents to return (100 max)"),
  entityId: z.string().optional().describe("The entity ID involved in the incident"),
  incidentNumber: z.string().optional().describe("Incident number(s), e.g. 4,5,20:50"),
  startedAfter: z.string().optional().describe("Return incidents started after this ISO8601 timestamp"),
  startedBefore: z.string().optional().describe("Return incidents started before this ISO8601 timestamp"),
  host: z.string().optional().describe("The host involved in the incident (comma separated)"),
  service: z.string().optional().describe("The service involved in the incident (comma separated)"),
  currentPhase: z.string().optional().describe("resolved, triggered or acknowledged (comma separated)"),
};
const reportingQuerySchema = objectSchema(reportingShape);
const reportingV2QuerySchema = objectSchema({
  ...reportingShape,
  routingKey: z.string().optional().describe("The original routing of the incident"),
});
const shiftLogSchema = objectSchema({
  team: z.string().min(1).describe("The VictorOps team 'slug'"),
  start: z.string().optional().describe("Return shift changes occurring after this ISO8601 timestamp"),
  end: z.string().optional().describe("Return shift changes occurring before this ISO8601 timestamp"),
  userName: z.string().optional().describe("Limit shift changes to this VictorOps user ID"),
});

const scheduleQuery = (p: z.infer<typeof teamScheduleSchema>): Record<string, string | number | undefined> => ({
  daysForward: p.daysForward,
  daysSkip: p.daysSkip,
  step: p.step,
});

const userScheduleQuery = (p: z.infer<typeof userScheduleSchema>): Record<string, string | number | undefined> => ({
  daysForward: p.daysForward,
  daysSkip: p.daysSkip,
  step: p.step,
});

const reportingQuery = (p: z.infer<typeof reportingQuerySchema>): Record<string, string | number | undefined> => ({
  offset: p.offset,
  limit: p.limit,
  entityId: p.entityId,
  incidentNumber: p.incidentNumber,
  startedAfter: p.startedAfter,
  startedBefore: p.startedBefore,
  host: p.host,
  service: p.service,
  currentPhase: p.currentPhase,
});

const reportingV2Query = (
  p: z.infer<typeof reportingV2QuerySchema>
): Record<string, string | number | undefined> => ({
  ...reportingQuery(p),
  routingKey: p.routingKey,
});

const shiftLogQuery = (p: z.infer<typeof shiftLogSchema>): Record<string, string | undefined> => ({
  start: p.start,
  end: p.end,
  userName: p.userName,
});

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<S>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_alert",
      description: "Retrieve the details of an alert sent to VictorOps (GET /api-public/v1/alerts/{uuid}).",
      method: "GET",
      path: "/api-public/v1/alerts/{uuid}",
      operationId: "getAlert",
      inputSchema: uuidSchema,
      handler: (input) => run(uuidSchema, input, (p) => client.getAlert(p.uuid)),
    },
    {
      name: "get_incidents",
      description: "Get currently open, acknowledged and recently resolved incidents.",
      method: "GET",
      path: "/api-public/v1/incidents",
      operationId: "getIncidents",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getIncidents()),
    },
    {
      name: "create_incident",
      description: "Create a new incident replicating the manual incident creation process.",
      method: "POST",
      path: "/api-public/v1/incidents",
      operationId: "createIncident",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.createIncident(p.body)),
    },
    {
      name: "ack_incidents",
      description: "Acknowledge an incident or list of incidents.",
      method: "PATCH",
      path: "/api-public/v1/incidents/ack",
      operationId: "ackIncidents",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.ackIncidents(p.body)),
    },
    {
      name: "ack_incidents_by_user",
      description: "Acknowledge all incidents for which a user was paged.",
      method: "PATCH",
      path: "/api-public/v1/incidents/byUser/ack",
      operationId: "ackIncidentsByUser",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.ackIncidentsByUser(p.body)),
    },
    {
      name: "resolve_incidents_by_user",
      description: "Resolve all incidents for which a user was paged.",
      method: "PATCH",
      path: "/api-public/v1/incidents/byUser/resolve",
      operationId: "resolveIncidentsByUser",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.resolveIncidentsByUser(p.body)),
    },
    {
      name: "reroute_incidents",
      description: "Reroute one or more incidents to new users and/or escalation policies.",
      method: "POST",
      path: "/api-public/v1/incidents/reroute",
      operationId: "rerouteIncidents",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.rerouteIncidents(p.body)),
    },
    {
      name: "resolve_incidents",
      description: "Resolve an incident or list of incidents.",
      method: "PATCH",
      path: "/api-public/v1/incidents/resolve",
      operationId: "resolveIncidents",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.resolveIncidents(p.body)),
    },
    {
      name: "get_maintenance_mode",
      description: "Get an organization's current maintenance mode state.",
      method: "GET",
      path: "/api-public/v1/maintenancemode",
      operationId: "getMaintenanceMode",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getMaintenanceMode()),
    },
    {
      name: "start_maintenance_mode",
      description: "Start maintenance mode for routing keys (or globally when names is empty).",
      method: "POST",
      path: "/api-public/v1/maintenancemode/start",
      operationId: "startMaintenanceMode",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.startMaintenanceMode(p.body)),
    },
    {
      name: "end_maintenance_mode",
      description: "End maintenance mode for routing keys.",
      method: "PUT",
      path: "/api-public/v1/maintenancemode/{maintenancemodeid}/end",
      operationId: "endMaintenanceMode",
      inputSchema: objectSchema({
        maintenancemodeid: z.string().min(1).describe("The id of the active maintenance mode"),
      }),
      handler: (input) =>
        run(
          objectSchema({ maintenancemodeid: z.string().min(1).describe("The id of the active maintenance mode") }),
          input,
          (p) => client.endMaintenanceMode(p.maintenancemodeid)
        ),
    },
    {
      name: "get_oncall_users",
      description: "Get all on-call users and teams for the organization.",
      method: "GET",
      path: "/api-public/v1/oncall/current",
      operationId: "getOnCallUsers",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getOnCallUsers()),
    },
    {
      name: "list_routing_keys",
      description: "List routing keys with their associated teams.",
      method: "GET",
      path: "/api-public/v1/org/routing-keys",
      operationId: "listRoutingKeys",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listRoutingKeys()),
    },
    {
      name: "list_overrides",
      description: "List all scheduled overrides on the organization.",
      method: "GET",
      path: "/api-public/v1/overrides",
      operationId: "listOverrides",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listOverrides()),
    },
    {
      name: "create_override",
      description: "Create a new scheduled override (ISO8601 start and end dates).",
      method: "POST",
      path: "/api-public/v1/overrides",
      operationId: "createOverride",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.createOverride(p.body)),
    },
    {
      name: "delete_override",
      description: "Delete a scheduled override.",
      method: "DELETE",
      path: "/api-public/v1/overrides/{publicId}",
      operationId: "deleteOverride",
      inputSchema: publicIdSchema,
      handler: (input) => run(publicIdSchema, input, (p) => client.deleteOverride(p.publicId)),
    },
    {
      name: "get_override",
      description: "Get the specified scheduled override.",
      method: "GET",
      path: "/api-public/v1/overrides/{publicId}",
      operationId: "getOverride",
      inputSchema: publicIdSchema,
      handler: (input) => run(publicIdSchema, input, (p) => client.getOverride(p.publicId)),
    },
    {
      name: "list_override_assignments",
      description: "Get the assignments for a scheduled override.",
      method: "GET",
      path: "/api-public/v1/overrides/{publicId}/assignments",
      operationId: "listOverrideAssignments",
      inputSchema: publicIdSchema,
      handler: (input) => run(publicIdSchema, input, (p) => client.listOverrideAssignments(p.publicId)),
    },
    {
      name: "delete_override_assignment",
      description: "Delete the assignment of a scheduled override for a policy slug.",
      method: "DELETE",
      path: "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
      operationId: "deleteOverrideAssignment",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, (p) => client.deleteOverrideAssignment(p.publicId, p.policySlug)),
    },
    {
      name: "get_override_assignment",
      description: "Get the assignment of a scheduled override for a policy slug.",
      method: "GET",
      path: "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
      operationId: "getOverrideAssignment",
      inputSchema: assignmentSchema,
      handler: (input) => run(assignmentSchema, input, (p) => client.getOverrideAssignment(p.publicId, p.policySlug)),
    },
    {
      name: "update_override_assignment",
      description: "Update the assignment of a scheduled override for a policy slug.",
      method: "PUT",
      path: "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
      operationId: "updateOverrideAssignment",
      inputSchema: withBody({
        publicId: z.string().min(1).describe("The publicId of the scheduled override"),
        policySlug: z.string().min(1).describe("The policySlug of the assignment"),
      }),
      handler: (input) =>
        run(
          withBody({
            publicId: z.string().min(1).describe("The publicId of the scheduled override"),
            policySlug: z.string().min(1).describe("The policySlug of the assignment"),
          }),
          input,
          (p) => client.updateOverrideAssignment(p.publicId, p.policySlug, p.body)
        ),
    },
    {
      name: "get_escalation_policies",
      description: "Retrieve a list of escalation policy information.",
      method: "GET",
      path: "/api-public/v1/policies",
      operationId: "getEscalationPolicies",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getEscalationPolicies()),
    },
    {
      name: "get_contact_types",
      description: "Get the available contact types (email, phone).",
      method: "GET",
      path: "/api-public/v1/policies/types/contacts",
      operationId: "getContactTypes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getContactTypes()),
    },
    {
      name: "get_notification_types",
      description: "Get the available notification types (push, email, sms, phone).",
      method: "GET",
      path: "/api-public/v1/policies/types/notifications",
      operationId: "getNotificationTypes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getNotificationTypes()),
    },
    {
      name: "get_timeout_types",
      description: "Get the available timeout values for paging policies.",
      method: "GET",
      path: "/api-public/v1/policies/types/timeouts",
      operationId: "getTimeoutTypes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getTimeoutTypes()),
    },
    {
      name: "take_oncall_for_policy",
      description: "Create an on-call override by replacing the on-call user of an escalation policy.",
      method: "PATCH",
      path: "/api-public/v1/policies/{policy}/oncall/user",
      operationId: "takeOnCallForPolicy",
      inputSchema: withBody({ policy: z.string().min(1).describe("The VictorOps policy 'slug'") }),
      handler: (input) =>
        run(withBody({ policy: z.string().min(1).describe("The VictorOps policy 'slug'") }), input, (p) =>
          client.takeOnCallForPolicy(p.policy, p.body)
        ),
    },
    {
      name: "get_user_paging_policy",
      description: "Get all paging policy steps for a user.",
      method: "GET",
      path: "/api-public/v1/profile/{username}/policies",
      operationId: "getUserPagingPolicy",
      inputSchema: usernameSchema,
      handler: (input) => run(usernameSchema, input, (p) => client.getUserPagingPolicy(p.username)),
    },
    {
      name: "create_paging_policy_step",
      description: "Create a paging policy step for a user.",
      method: "POST",
      path: "/api-public/v1/profile/{username}/policies",
      operationId: "createPagingPolicyStep",
      inputSchema: withBody({ username: z.string().min(1).describe("The VictorOps username") }),
      handler: (input) =>
        run(withBody({ username: z.string().min(1).describe("The VictorOps username") }), input, (p) =>
          client.createPagingPolicyStep(p.username, p.body)
        ),
    },
    {
      name: "get_paging_policy_step",
      description: "Get one paging policy step.",
      method: "GET",
      path: "/api-public/v1/profile/{username}/policies/{step}",
      operationId: "getPagingPolicyStep",
      inputSchema: stepSchema,
      handler: (input) => run(stepSchema, input, (p) => client.getPagingPolicyStep(p.username, p.step)),
    },
    {
      name: "create_paging_policy_step_rule",
      description: "Create a rule for a paging policy step.",
      method: "POST",
      path: "/api-public/v1/profile/{username}/policies/{step}",
      operationId: "createPagingPolicyStepRule",
      inputSchema: withBody({
        username: z.string().min(1).describe("The VictorOps username"),
        step: z.number().int().describe("Paging policy step"),
      }),
      handler: (input) =>
        run(
          withBody({
            username: z.string().min(1).describe("The VictorOps username"),
            step: z.number().int().describe("Paging policy step"),
          }),
          input,
          (p) => client.createPagingPolicyStepRule(p.username, p.step, p.body)
        ),
    },
    {
      name: "update_paging_policy_step",
      description: "Update a paging policy step.",
      method: "PUT",
      path: "/api-public/v1/profile/{username}/policies/{step}",
      operationId: "updatePagingPolicyStep",
      inputSchema: withBody({
        username: z.string().min(1).describe("The VictorOps username"),
        step: z.number().int().describe("Paging policy step"),
      }),
      handler: (input) =>
        run(
          withBody({
            username: z.string().min(1).describe("The VictorOps username"),
            step: z.number().int().describe("Paging policy step"),
          }),
          input,
          (p) => client.updatePagingPolicyStep(p.username, p.step, p.body)
        ),
    },
    {
      name: "delete_paging_policy_step_rule",
      description: "Delete a rule from a paging policy step.",
      method: "DELETE",
      path: "/api-public/v1/profile/{username}/policies/{step}/{rule}",
      operationId: "deletePagingPolicyStepRule",
      inputSchema: ruleSchema,
      handler: (input) => run(ruleSchema, input, (p) => client.deletePagingPolicyStepRule(p.username, p.step, p.rule)),
    },
    {
      name: "get_paging_policy_step_rule",
      description: "Get a rule from a paging policy step.",
      method: "GET",
      path: "/api-public/v1/profile/{username}/policies/{step}/{rule}",
      operationId: "getPagingPolicyStepRule",
      inputSchema: ruleSchema,
      handler: (input) => run(ruleSchema, input, (p) => client.getPagingPolicyStepRule(p.username, p.step, p.rule)),
    },
    {
      name: "update_paging_policy_step_rule",
      description: "Update a rule for a paging policy step.",
      method: "PUT",
      path: "/api-public/v1/profile/{username}/policies/{step}/{rule}",
      operationId: "updatePagingPolicyStepRule",
      inputSchema: withBody({
        username: z.string().min(1).describe("The VictorOps username"),
        step: z.number().int().describe("Paging policy step"),
        rule: z.number().int().describe("Rule for a paging policy step"),
      }),
      handler: (input) =>
        run(
          withBody({
            username: z.string().min(1).describe("The VictorOps username"),
            step: z.number().int().describe("Paging policy step"),
            rule: z.number().int().describe("Rule for a paging policy step"),
          }),
          input,
          (p) => client.updatePagingPolicyStepRule(p.username, p.step, p.rule, p.body)
        ),
    },
    {
      name: "list_teams",
      description: "Get a list of teams for your organization.",
      method: "GET",
      path: "/api-public/v1/team",
      operationId: "listTeams",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listTeams()),
    },
    {
      name: "add_team",
      description: "Add a team to your organization.",
      method: "POST",
      path: "/api-public/v1/team",
      operationId: "addTeam",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.addTeam(p.body)),
    },
    {
      name: "remove_team",
      description: "Remove a team from your organization.",
      method: "DELETE",
      path: "/api-public/v1/team/{team}",
      operationId: "removeTeam",
      inputSchema: teamSchema,
      handler: (input) => run(teamSchema, input, (p) => client.removeTeam(p.team)),
    },
    {
      name: "get_team",
      description: "Get the information for the specified team.",
      method: "GET",
      path: "/api-public/v1/team/{team}",
      operationId: "getTeam",
      inputSchema: teamSchema,
      handler: (input) => run(teamSchema, input, (p) => client.getTeam(p.team)),
    },
    {
      name: "update_team",
      description: "Update the designated team.",
      method: "PUT",
      path: "/api-public/v1/team/{team}",
      operationId: "updateTeam",
      inputSchema: withBody({ team: z.string().min(1).describe("The VictorOps team 'slug'") }),
      handler: (input) =>
        run(withBody({ team: z.string().min(1).describe("The VictorOps team 'slug'") }), input, (p) =>
          client.updateTeam(p.team, p.body)
        ),
    },
    {
      name: "get_team_admins",
      description: "Retrieve a list of team admins for a team.",
      method: "GET",
      path: "/api-public/v1/team/{team}/admins",
      operationId: "getTeamAdmins",
      inputSchema: teamSchema,
      handler: (input) => run(teamSchema, input, (p) => client.getTeamAdmins(p.team)),
    },
    {
      name: "list_team_members",
      description: "Retrieve a list of members for a team.",
      method: "GET",
      path: "/api-public/v1/team/{team}/members",
      operationId: "listTeamMembers",
      inputSchema: teamSchema,
      handler: (input) => run(teamSchema, input, (p) => client.listTeamMembers(p.team)),
    },
    {
      name: "add_team_member",
      description: "Add a team member to your team.",
      method: "POST",
      path: "/api-public/v1/team/{team}/members",
      operationId: "addTeamMember",
      inputSchema: withBody({ team: z.string().min(1).describe("The VictorOps team 'slug'") }),
      handler: (input) =>
        run(withBody({ team: z.string().min(1).describe("The VictorOps team 'slug'") }), input, (p) =>
          client.addTeamMember(p.team, p.body)
        ),
    },
    {
      name: "remove_team_member",
      description: "Remove a team member from your team.",
      method: "DELETE",
      path: "/api-public/v1/team/{team}/members/{user}",
      operationId: "removeTeamMember",
      inputSchema: withBody({
        team: z.string().min(1).describe("The VictorOps team 'slug'"),
        user: z.string().min(1).describe("The team member username"),
      }),
      handler: (input) =>
        run(
          withBody({
            team: z.string().min(1).describe("The VictorOps team 'slug'"),
            user: z.string().min(1).describe("The team member username"),
          }),
          input,
          (p) => client.removeTeamMember(p.team, p.user, p.body)
        ),
    },
    {
      name: "get_team_oncall_schedule",
      description: "Get the on-call schedule for a team, including overrides (v1, deprecated upstream).",
      method: "GET",
      path: "/api-public/v1/team/{team}/oncall/schedule",
      operationId: "getTeamOnCallSchedule",
      inputSchema: teamScheduleSchema,
      handler: (input) =>
        run(teamScheduleSchema, input, (p) =>
          client.getTeamOnCallSchedule(p.team, scheduleQuery(p))
        ),
    },
    {
      name: "take_oncall_for_team",
      description: "Replace the currently on-call user of a team (deprecated upstream).",
      method: "PATCH",
      path: "/api-public/v1/team/{team}/oncall/user",
      operationId: "takeOnCallForTeam",
      inputSchema: withBody({ team: z.string().min(1).describe("The VictorOps team 'slug'") }),
      handler: (input) =>
        run(withBody({ team: z.string().min(1).describe("The VictorOps team 'slug'") }), input, (p) =>
          client.takeOnCallForTeam(p.team, p.body)
        ),
    },
    {
      name: "get_team_policies",
      description: "Get the escalation policies for the specified team.",
      method: "GET",
      path: "/api-public/v1/team/{team}/policies",
      operationId: "getTeamPolicies",
      inputSchema: teamSchema,
      handler: (input) => run(teamSchema, input, (p) => client.getTeamPolicies(p.team)),
    },
    {
      name: "list_users",
      description: "Get a list of users for your organization.",
      method: "GET",
      path: "/api-public/v1/user",
      operationId: "listUsers",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listUsers()),
    },
    {
      name: "add_user",
      description: "Add a user to your organization.",
      method: "POST",
      path: "/api-public/v1/user",
      operationId: "addUser",
      inputSchema: withBody({}),
      handler: (input) => run(withBody({}), input, (p) => client.addUser(p.body)),
    },
    {
      name: "remove_user",
      description: "Remove a user from your organization, optionally with a replacement.",
      method: "DELETE",
      path: "/api-public/v1/user/{user}",
      operationId: "removeUser",
      inputSchema: withBody({ user: z.string().min(1).describe("The VictorOps user ID") }),
      handler: (input) =>
        run(withBody({ user: z.string().min(1).describe("The VictorOps user ID") }), input, (p) =>
          client.removeUser(p.user, p.body)
        ),
    },
    {
      name: "get_user",
      description: "Get the information for the specified user.",
      method: "GET",
      path: "/api-public/v1/user/{user}",
      operationId: "getUser",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getUser(p.user)),
    },
    {
      name: "update_user",
      description: "Update the designated user.",
      method: "PUT",
      path: "/api-public/v1/user/{user}",
      operationId: "updateUser",
      inputSchema: withBody({ user: z.string().min(1).describe("The VictorOps user ID") }),
      handler: (input) =>
        run(withBody({ user: z.string().min(1).describe("The VictorOps user ID") }), input, (p) =>
          client.updateUser(p.user, p.body)
        ),
    },
    {
      name: "get_contact_methods",
      description: "Get all contact methods (devices, emails, phones) for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods",
      operationId: "getContactMethods",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getContactMethods(p.user)),
    },
    {
      name: "get_contact_devices",
      description: "Get all contact devices for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods/devices",
      operationId: "getContactDevices",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getContactDevices(p.user)),
    },
    {
      name: "delete_contact_device",
      description: "Delete a contact device for a user.",
      method: "DELETE",
      path: "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
      operationId: "deleteContactDevice",
      inputSchema: contactSchema,
      handler: (input) => run(contactSchema, input, (p) => client.deleteContactDevice(p.user, p.contactId)),
    },
    {
      name: "get_contact_device",
      description: "Get the indicated contact device for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
      operationId: "getContactDevice",
      inputSchema: contactSchema,
      handler: (input) => run(contactSchema, input, (p) => client.getContactDevice(p.user, p.contactId)),
    },
    {
      name: "update_contact_device",
      description: "Update a contact device for a user.",
      method: "PUT",
      path: "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
      operationId: "updateContactDevice",
      inputSchema: withBody({
        user: z.string().min(1).describe("The VictorOps user ID"),
        contactId: z.string().min(1).describe("The unique contact identifier"),
      }),
      handler: (input) =>
        run(
          withBody({
            user: z.string().min(1).describe("The VictorOps user ID"),
            contactId: z.string().min(1).describe("The unique contact identifier"),
          }),
          input,
          (p) => client.updateContactDevice(p.user, p.contactId, p.body)
        ),
    },
    {
      name: "get_contact_emails",
      description: "Get the contact emails for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods/emails",
      operationId: "getContactEmails",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getContactEmails(p.user)),
    },
    {
      name: "create_contact_email",
      description: "Create a contact email for a user.",
      method: "POST",
      path: "/api-public/v1/user/{user}/contact-methods/emails",
      operationId: "createContactEmail",
      inputSchema: withBody({ user: z.string().min(1).describe("The VictorOps user ID") }),
      handler: (input) =>
        run(withBody({ user: z.string().min(1).describe("The VictorOps user ID") }), input, (p) =>
          client.createContactEmail(p.user, p.body)
        ),
    },
    {
      name: "delete_contact_email",
      description: "Delete the indicated contact email for a user.",
      method: "DELETE",
      path: "/api-public/v1/user/{user}/contact-methods/emails/{contactId}",
      operationId: "deleteContactEmail",
      inputSchema: contactSchema,
      handler: (input) => run(contactSchema, input, (p) => client.deleteContactEmail(p.user, p.contactId)),
    },
    {
      name: "get_contact_email",
      description: "Get the indicated contact email for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods/emails/{contactId}",
      operationId: "getContactEmail",
      inputSchema: contactSchema,
      handler: (input) => run(contactSchema, input, (p) => client.getContactEmail(p.user, p.contactId)),
    },
    {
      name: "get_contact_phones",
      description: "Get the contact phones for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods/phones",
      operationId: "getContactPhones",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getContactPhones(p.user)),
    },
    {
      name: "create_contact_phone",
      description: "Create a contact phone for a user.",
      method: "POST",
      path: "/api-public/v1/user/{user}/contact-methods/phones",
      operationId: "createContactPhone",
      inputSchema: withBody({ user: z.string().min(1).describe("The VictorOps user ID") }),
      handler: (input) =>
        run(withBody({ user: z.string().min(1).describe("The VictorOps user ID") }), input, (p) =>
          client.createContactPhone(p.user, p.body)
        ),
    },
    {
      name: "delete_contact_phone",
      description: "Delete the indicated contact phone for a user.",
      method: "DELETE",
      path: "/api-public/v1/user/{user}/contact-methods/phones/{contactId}",
      operationId: "deleteContactPhone",
      inputSchema: contactSchema,
      handler: (input) => run(contactSchema, input, (p) => client.deleteContactPhone(p.user, p.contactId)),
    },
    {
      name: "get_contact_phone",
      description: "Get the indicated contact phone for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/contact-methods/phones/{contactId}",
      operationId: "getContactPhone",
      inputSchema: contactSchema,
      handler: (input) => run(contactSchema, input, (p) => client.getContactPhone(p.user, p.contactId)),
    },
    {
      name: "get_user_oncall_schedule",
      description: "Get the on-call schedule for a user across all teams (v1, deprecated upstream).",
      method: "GET",
      path: "/api-public/v1/user/{user}/oncall/schedule",
      operationId: "getUserOnCallSchedule",
      inputSchema: userScheduleSchema,
      handler: (input) =>
        run(userScheduleSchema, input, (p) => client.getUserOnCallSchedule(p.user, userScheduleQuery(p))),
    },
    {
      name: "get_user_policies",
      description: "Get the paging policies configured for a user.",
      method: "GET",
      path: "/api-public/v1/user/{user}/policies",
      operationId: "getUserPolicies",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getUserPolicies(p.user)),
    },
    {
      name: "get_user_teams",
      description: "Retrieve the user's team membership.",
      method: "GET",
      path: "/api-public/v1/user/{user}/teams",
      operationId: "getUserTeams",
      inputSchema: userSchema,
      handler: (input) => run(userSchema, input, (p) => client.getUserTeams(p.user)),
    },
    {
      name: "get_team_oncall_schedule_v2",
      description: "Get the on-call schedule for a team, including overrides (v2).",
      method: "GET",
      path: "/api-public/v2/team/{team}/oncall/schedule",
      operationId: "getTeamOnCallScheduleV2",
      inputSchema: teamScheduleSchema,
      handler: (input) =>
        run(teamScheduleSchema, input, (p) => client.getTeamOnCallScheduleV2(p.team, scheduleQuery(p))),
    },
    {
      name: "get_user_oncall_schedule_v2",
      description: "Get the on-call schedule for a user across all teams (v2).",
      method: "GET",
      path: "/api-public/v2/user/{user}/oncall/schedule",
      operationId: "getUserOnCallScheduleV2",
      inputSchema: userScheduleSchema,
      handler: (input) =>
        run(userScheduleSchema, input, (p) => client.getUserOnCallScheduleV2(p.user, userScheduleQuery(p))),
    },
    {
      name: "search_incidents",
      description: "Search incident history with date ranges and filters (v1, deprecated upstream).",
      method: "GET",
      path: "/api-reporting/v1/incidents",
      operationId: "searchIncidents",
      inputSchema: reportingQuerySchema,
      handler: (input) => run(reportingQuerySchema, input, (p) => client.searchIncidents(reportingQuery(p))),
    },
    {
      name: "get_team_shift_changes",
      description: "A list of user shift changes for a team over a time interval.",
      method: "GET",
      path: "/api-reporting/v1/team/{team}/oncall/log",
      operationId: "getTeamShiftChanges",
      inputSchema: shiftLogSchema,
      handler: (input) =>
        run(shiftLogSchema, input, (p) => client.getTeamShiftChanges(p.team, shiftLogQuery(p))),
    },
    {
      name: "search_incidents_v2",
      description: "Search incident history with date ranges, filters and routing key (v2).",
      method: "GET",
      path: "/api-reporting/v2/incidents",
      operationId: "searchIncidentsV2",
      inputSchema: reportingV2QuerySchema,
      handler: (input) =>
        run(reportingV2QuerySchema, input, (p) => client.searchIncidentsV2(reportingV2Query(p))),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
