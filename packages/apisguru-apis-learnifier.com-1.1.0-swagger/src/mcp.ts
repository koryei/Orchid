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

/** Semantic MCP server exposing every operation of the Learnifier API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-learnifier.com-1.1.0-swagger";
const SERVER_VERSION = "1.1.0";

const idSchema = z.union([z.number().int(), z.string().min(1)]);
const extidSchema = z.string().min(1).describe("External id of the resource");
const uuidSchema = z.string().uuid();
const emptySchema = z.object({}).strict();
const extQuerySchema = z.object({ extid: extidSchema }).strict();
const orgProjectSchema = z.object({ orgid: idSchema, projectid: idSchema }).strict();
const orgProjectParticipantSchema = z
  .object({ orgid: idSchema, projectid: idSchema, participantId: idSchema })
  .strict();
const orgGroupSchema = z.object({ orgid: idSchema, groupid: idSchema }).strict();

const userBodySchema = z
  .object({
    primaryEmail: z.string().email().optional(),
    displayName: z.string().optional(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    externalId: z.string().max(255).optional(),
    locale: z.string().optional(),
    hardLock: z.boolean().optional(),
    homeOrg: z.number().int().optional(),
  })
  .strict();

const orgUnitBodySchema = z
  .object({
    displayName: z.string().min(1),
    caller: z.string().uuid().optional(),
    clientNumber: z.string().optional(),
    country: z.string().optional(),
    externalId: z.string().max(255).optional(),
    parent: z.number().optional(),
  })
  .strict();

const updateOrgUnitSchema = z
  .object({
    caller: z.string().uuid().optional(),
    clientNumber: z.string().optional(),
    country: z.string().optional(),
    displayName: z.string().min(1).optional(),
    externalId: z.string().max(255).optional(),
    parent: z.number().optional(),
  })
  .strict();

const addProjectSchema = z
  .object({
    name: z.string().min(1),
    designId: z.number().int(),
    country: z.string().optional(),
    createdBy: z.string().uuid().optional(),
    locale: z.string().optional(),
    note: z.string().optional(),
    timezone: z.string().optional(),
    userDescription: z.string().optional(),
    userTitle: z.string().optional(),
  })
  .strict();

const updateProjectSchema = z
  .object({
    name: z.string().min(1).optional(),
    note: z.string().optional(),
    country: z.string().optional(),
    locale: z.string().optional(),
    timezone: z.string().optional(),
    status: z.enum(["ACTIVATED", "NEW", "DISABLED"]).optional(),
    userDescription: z.string().optional(),
    userTitle: z.string().optional(),
  })
  .strict();

const addParticipantSchema = z
  .object({
    email: z.string().email().optional(),
    userid: z.string().uuid().optional(),
    extid: z.string().optional(),
  })
  .strict();

const addUserGroupSchema = z
  .object({
    name: z.string().min(1),
    parent: z.number().int().optional(),
  })
  .strict();

const addUserGroupMemberSchema = z.object({ uuid: z.string().uuid() }).strict();

const updateOrgUnitArgs = z.object({ orgid: idSchema, body: updateOrgUnitSchema }).strict();
const createProjectArgs = z.object({ orgid: idSchema, body: addProjectSchema }).strict();
const updateProjectArgs = z
  .object({ orgid: idSchema, projectid: idSchema, body: updateProjectSchema })
  .strict();
const addParticipantArgs = z
  .object({ orgid: idSchema, projectid: idSchema, body: addParticipantSchema })
  .strict();
const createUserGroupArgs = z.object({ orgid: idSchema, body: addUserGroupSchema }).strict();
const addUserGroupMemberArgs = z
  .object({ orgid: idSchema, groupid: idSchema, body: addUserGroupMemberSchema })
  .strict();
const removeGroupMemberArgs = z
  .object({ orgid: idSchema, groupid: idSchema, uuid: uuidSchema })
  .strict();
const listUsersArgs = z
  .object({ limit: z.number().int().optional(), offset: z.number().int().optional() })
  .strict();
const updateUserArgs = z.object({ userid: idSchema, body: userBodySchema }).strict();
const userIdArgs = z.object({ userid: idSchema }).strict();
const profilePicArgs = z.object({ userid: idSchema, apikey: z.string().min(1) }).strict();
const orgIdArgs = z.object({ orgid: idSchema }).strict();
const groupIdArgs = z.object({ groupid: idSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data instanceof Response) {
    const contentType = data.headers.get("Content-Type") ?? "application/octet-stream";
    return { content: [{ type: "text", text: `binary response (${contentType}, ${data.status})` }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as z.output<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 * One tool per OpenAPI operation, all with strict Zod input schemas.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "list_course_designs",
      description: "Lists all global course design templates (GET /coursedesigns).",
      method: "GET",
      path: "/coursedesigns",
      operationId: "listCourseDesigns",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listCourseDesigns()),
    },
    {
      name: "get_org_unit_by_external_id",
      description: "Returns the organization unit with the given external id (GET /extorgunit).",
      method: "GET",
      path: "/extorgunit",
      operationId: "getOrgUnitByExternalId",
      inputSchema: extQuerySchema,
      handler: (input) =>
        run(extQuerySchema, input, async (parsed) => client.getOrgUnitByExternalId(parsed.extid)),
    },
    {
      name: "get_participation_by_external_id",
      description: "Gets a participation by external id (GET /extparticipation).",
      method: "GET",
      path: "/extparticipation",
      operationId: "getParticipationByExternalId",
      inputSchema: extQuerySchema,
      handler: (input) =>
        run(extQuerySchema, input, async (parsed) =>
          client.getParticipationByExternalId(parsed.extid)
        ),
    },
    {
      name: "get_project_by_external_id",
      description: "Gets a project by external id (GET /extproject).",
      method: "GET",
      path: "/extproject",
      operationId: "getProjectByExternalId",
      inputSchema: extQuerySchema,
      handler: (input) =>
        run(extQuerySchema, input, async (parsed) => client.getProjectByExternalId(parsed.extid)),
    },
    {
      name: "get_user_by_external_id",
      description: "Gets a user by external id (GET /extuser).",
      method: "GET",
      path: "/extuser",
      operationId: "getUserByExternalId",
      inputSchema: extQuerySchema,
      handler: (input) =>
        run(extQuerySchema, input, async (parsed) => client.getUserByExternalId(parsed.extid)),
    },
    {
      name: "list_global_user_groups",
      description: "Lists Global User Groups for the realm (GET /globalusergroups).",
      method: "GET",
      path: "/globalusergroups",
      operationId: "listGlobalUserGroups",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listGlobalUserGroups()),
    },
    {
      name: "list_global_user_group_members",
      description: "Lists all users in groups based on the given global group id.",
      method: "GET",
      path: "/globalusergroups/{groupid}/members",
      operationId: "listGlobalUserGroupMembers",
      inputSchema: groupIdArgs,
      handler: (input) =>
        run(groupIdArgs, input, async (parsed) =>
          client.listGlobalUserGroupMembers(parsed.groupid)
        ),
    },
    {
      name: "list_org_units",
      description: "Lists the available organization units (GET /orgunits).",
      method: "GET",
      path: "/orgunits",
      operationId: "listOrgUnits",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listOrgUnits()),
    },
    {
      name: "add_org_unit",
      description: "Adds an organization unit (POST /orgunits).",
      method: "POST",
      path: "/orgunits",
      operationId: "addOrgUnit",
      inputSchema: orgUnitBodySchema,
      handler: (input) =>
        run(orgUnitBodySchema, input, async (parsed) => client.addOrgUnit(parsed)),
    },
    {
      name: "get_org_unit",
      description: "Returns information about the specified organization unit.",
      method: "GET",
      path: "/orgunits/{orgid}",
      operationId: "getOrgUnit",
      inputSchema: orgIdArgs,
      handler: (input) =>
        run(orgIdArgs, input, async (parsed) => client.getOrgUnit(parsed.orgid)),
    },
    {
      name: "update_org_unit",
      description: "Updates an organization unit (PATCH /orgunits/{orgid}).",
      method: "PATCH",
      path: "/orgunits/{orgid}",
      operationId: "updateOrgUnit",
      inputSchema: updateOrgUnitArgs,
      handler: (input) =>
        run(updateOrgUnitArgs, input, async (parsed) =>
          client.updateOrgUnit(parsed.orgid, parsed.body)
        ),
    },
    {
      name: "list_org_unit_projects",
      description: "Returns the available projects for the organization unit.",
      method: "GET",
      path: "/orgunits/{orgid}/projects",
      operationId: "listOrgUnitProjects",
      inputSchema: orgIdArgs,
      handler: (input) =>
        run(orgIdArgs, input, async (parsed) => client.listOrgUnitProjects(parsed.orgid)),
    },
    {
      name: "create_project",
      description: "Creates a new project in the organization unit.",
      method: "POST",
      path: "/orgunits/{orgid}/projects",
      operationId: "createProject",
      inputSchema: createProjectArgs,
      handler: (input) =>
        run(createProjectArgs, input, async (parsed) =>
          client.createProject(parsed.orgid, parsed.body)
        ),
    },
    {
      name: "delete_project",
      description: "Deletes the project if it contains no participants.",
      method: "DELETE",
      path: "/orgunits/{orgid}/projects/{projectid}",
      operationId: "deleteProject",
      inputSchema: orgProjectSchema,
      handler: (input) =>
        run(orgProjectSchema, input, async (parsed) =>
          client.deleteProject(parsed.orgid, parsed.projectid)
        ),
    },
    {
      name: "get_project",
      description: "Returns project information.",
      method: "GET",
      path: "/orgunits/{orgid}/projects/{projectid}",
      operationId: "getProject",
      inputSchema: orgProjectSchema,
      handler: (input) =>
        run(orgProjectSchema, input, async (parsed) =>
          client.getProject(parsed.orgid, parsed.projectid)
        ),
    },
    {
      name: "update_project",
      description: "Updates information about a project.",
      method: "PATCH",
      path: "/orgunits/{orgid}/projects/{projectid}",
      operationId: "updateProject",
      inputSchema: updateProjectArgs,
      handler: (input) =>
        run(updateProjectArgs, input, async (parsed) =>
          client.updateProject(parsed.orgid, parsed.projectid, parsed.body)
        ),
    },
    {
      name: "list_project_participants",
      description: "Returns project participants.",
      method: "GET",
      path: "/orgunits/{orgid}/projects/{projectid}/participants",
      operationId: "listProjectParticipants",
      inputSchema: orgProjectSchema,
      handler: (input) =>
        run(orgProjectSchema, input, async (parsed) =>
          client.listProjectParticipants(parsed.orgid, parsed.projectid)
        ),
    },
    {
      name: "add_participant",
      description: "Adds a user to the project, creating participant information.",
      method: "POST",
      path: "/orgunits/{orgid}/projects/{projectid}/participants",
      operationId: "addParticipant",
      inputSchema: addParticipantArgs,
      handler: (input) =>
        run(addParticipantArgs, input, async (parsed) =>
          client.addParticipant(parsed.orgid, parsed.projectid, parsed.body)
        ),
    },
    {
      name: "delete_participant",
      description: "Deletes a participant from a project.",
      method: "DELETE",
      path: "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}",
      operationId: "deleteParticipant",
      inputSchema: orgProjectParticipantSchema,
      handler: (input) =>
        run(orgProjectParticipantSchema, input, async (parsed) =>
          client.deleteParticipant(parsed.orgid, parsed.projectid, parsed.participantId)
        ),
    },
    {
      name: "activate_participant",
      description: "Activates a participant so that it can be used.",
      method: "POST",
      path: "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate",
      operationId: "activateParticipant",
      inputSchema: orgProjectParticipantSchema,
      handler: (input) =>
        run(orgProjectParticipantSchema, input, async (parsed) =>
          client.activateParticipant(parsed.orgid, parsed.projectid, parsed.participantId)
        ),
    },
    {
      name: "participant_login_link",
      description: "Returns a single sign on link for the participant.",
      method: "POST",
      path: "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink",
      operationId: "participantLoginLink",
      inputSchema: orgProjectParticipantSchema,
      handler: (input) =>
        run(orgProjectParticipantSchema, input, async (parsed) =>
          client.participantLoginLink(parsed.orgid, parsed.projectid, parsed.participantId)
        ),
    },
    {
      name: "list_project_team_members",
      description: "Returns the project team members.",
      method: "GET",
      path: "/orgunits/{orgid}/projects/{projectid}/teammembers",
      operationId: "listProjectTeamMembers",
      inputSchema: orgProjectSchema,
      handler: (input) =>
        run(orgProjectSchema, input, async (parsed) =>
          client.listProjectTeamMembers(parsed.orgid, parsed.projectid)
        ),
    },
    {
      name: "list_user_groups",
      description: "Returns a list of User Groups for the org unit.",
      method: "GET",
      path: "/orgunits/{orgid}/usergroups",
      operationId: "listUserGroups",
      inputSchema: orgIdArgs,
      handler: (input) =>
        run(orgIdArgs, input, async (parsed) => client.listUserGroups(parsed.orgid)),
    },
    {
      name: "create_user_group",
      description: "Creates a User Group in the org unit.",
      method: "POST",
      path: "/orgunits/{orgid}/usergroups",
      operationId: "createUserGroup",
      inputSchema: createUserGroupArgs,
      handler: (input) =>
        run(createUserGroupArgs, input, async (parsed) =>
          client.createUserGroup(parsed.orgid, parsed.body)
        ),
    },
    {
      name: "get_user_group",
      description: "Returns a single User Group.",
      method: "GET",
      path: "/orgunits/{orgid}/usergroups/{groupid}",
      operationId: "getUserGroup",
      inputSchema: orgGroupSchema,
      handler: (input) =>
        run(orgGroupSchema, input, async (parsed) =>
          client.getUserGroup(parsed.orgid, parsed.groupid)
        ),
    },
    {
      name: "list_user_group_members",
      description: "Returns a list of all members in the User Group.",
      method: "GET",
      path: "/orgunits/{orgid}/usergroups/{groupid}/members",
      operationId: "listUserGroupMembers",
      inputSchema: orgGroupSchema,
      handler: (input) =>
        run(orgGroupSchema, input, async (parsed) =>
          client.listUserGroupMembers(parsed.orgid, parsed.groupid)
        ),
    },
    {
      name: "add_user_group_member",
      description: "Adds a user to the user group.",
      method: "POST",
      path: "/orgunits/{orgid}/usergroups/{groupid}/members",
      operationId: "addUserGroupMember",
      inputSchema: addUserGroupMemberArgs,
      handler: (input) =>
        run(addUserGroupMemberArgs, input, async (parsed) =>
          client.addUserGroupMember(parsed.orgid, parsed.groupid, parsed.body)
        ),
    },
    {
      name: "remove_user_group_member",
      description: "Removes a user from a user group.",
      method: "DELETE",
      path: "/orgunits/{orgid}/usergroups/{groupid}/members/{uuid}",
      operationId: "removeUserGroupMember",
      inputSchema: removeGroupMemberArgs,
      handler: (input) =>
        run(removeGroupMemberArgs, input, async (parsed) =>
          client.removeUserGroupMember(parsed.orgid, parsed.groupid, parsed.uuid)
        ),
    },
    {
      name: "list_users",
      description: "Lists all users with optional limit and offset paging.",
      method: "GET",
      path: "/users",
      operationId: "listUsers",
      inputSchema: listUsersArgs,
      handler: (input) =>
        run(listUsersArgs, input, async (parsed) =>
          client.listUsers({ limit: parsed.limit, offset: parsed.offset })
        ),
    },
    {
      name: "add_user",
      description: "Adds a user. No two users can share the same email address.",
      method: "POST",
      path: "/users",
      operationId: "addUser",
      inputSchema: userBodySchema,
      handler: (input) => run(userBodySchema, input, async (parsed) => client.addUser(parsed)),
    },
    {
      name: "get_user",
      description: "Returns information about a user.",
      method: "GET",
      path: "/users/{userid}",
      operationId: "getUser",
      inputSchema: userIdArgs,
      handler: (input) =>
        run(userIdArgs, input, async (parsed) => client.getUser(parsed.userid)),
    },
    {
      name: "update_user",
      description: "Updates a user. Values present in the input are set.",
      method: "PATCH",
      path: "/users/{userid}",
      operationId: "updateUser",
      inputSchema: updateUserArgs,
      handler: (input) =>
        run(updateUserArgs, input, async (parsed) =>
          client.updateUser(parsed.userid, parsed.body)
        ),
    },
    {
      name: "get_user_profile_picture",
      description: "Returns a thumbnail picture of the user. Requires the user id and API key.",
      method: "GET",
      path: "/users/{userid}/pic?key={APIKEY}",
      operationId: "getUserProfilePicture",
      inputSchema: profilePicArgs,
      handler: (input) =>
        run(profilePicArgs, input, async (parsed) =>
          client.getUserProfilePicture(parsed.userid, parsed.apikey)
        ),
    },
    {
      name: "get_user_project_participations",
      description: "Returns information about the projects the user is a participant in.",
      method: "GET",
      path: "/users/{userid}/projectParticipations",
      operationId: "getUserProjectParticipations",
      inputSchema: userIdArgs,
      handler: (input) =>
        run(userIdArgs, input, async (parsed) =>
          client.getUserProjectParticipations(parsed.userid)
        ),
    },
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
