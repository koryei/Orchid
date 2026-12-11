import { z } from "zod";
import { ApiError, RitcClient, type JsonObject, type RuleGroupRunInput } from "./client";
import { MAX_PATH_PARAM_LENGTH, assertSafeJson, redactSecret } from "./security";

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

/** Tool descriptor as advertised by `listTools()`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Ritc API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ritc.io-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

/** Longest free-form string accepted by a tool schema. */
const MAX_STRING_LENGTH = 8_192;

/** Largest array accepted by a tool schema. */
const MAX_ARRAY_LENGTH = 256;

/** Largest object accepted by a tool schema. */
const MAX_OBJECT_KEYS = 256;

function idParam(description: string): z.ZodString {
  return z.string().min(1).max(MAX_PATH_PARAM_LENGTH).describe(description);
}

const freeObject = z
  .record(z.string(), z.unknown())
  .refine((value) => Object.keys(value).length <= MAX_OBJECT_KEYS, { message: "Too many object keys" });
const breakQuery = z
  .boolean()
  .optional()
  .describe("Do not continue with remaining rules after a rule fires");

const emptyInput = z.object({}).strict();

const actionIdInput = z.object({ action_id: idParam("Id of action") }).strict();
const appIdInput = z.object({ app_id: idParam("Id of App") }).strict();
const channelIdInput = z.object({ channel_id: idParam("Id of Channel") }).strict();
const channelUserInput = z
  .object({ channel_id: idParam("Id of Channel"), user_id: idParam("Id of User") })
  .strict();
const channelFunctionInput = z
  .object({ channel_id: idParam("Id of Channel"), function_id: idParam("Id of Channel Function") })
  .strict();
const ruleIdInput = z.object({ rule_id: idParam("Id of rule") }).strict();
const triggerIdInput = z.object({ trigger_id: idParam("Id of Trigger") }).strict();
const userIdInput = z.object({ user_id: idParam("Id of user") }).strict();
const adminUserIdInput = z.object({ user_id: idParam("Id of Admin User") }).strict();
const userChannelInput = z
  .object({ user_id: idParam("Id of User"), channel_id: idParam("Id of Channel") })
  .strict();
const userRuleInput = z
  .object({ user_id: idParam("Id of User"), rule_id: idParam("Id of Rule") })
  .strict();
const runGroupInput = z
  .object({
    rule_id_list: idParam("Ids of rules in the group, separated by commas, no spaces"),
    break_when_rule_fires: breakQuery,
    initial_data: freeObject.optional().describe("Initial data handed to the rules"),
  })
  .strict();
const runAppInput = z
  .object({
    break_when_rule_fires: breakQuery,
    initial_data: freeObject.optional().describe("Initial data handed to the rules"),
  })
  .strict();
const runRuleInput = z
  .object({
    rule_id: idParam("Id of rule"),
    initial_data: freeObject.optional().describe("Initial data handed to the rule"),
  })
  .strict();
const logInput = z.object({ payload: freeObject.describe("Log message payload") }).strict();

const actionBody = z
  .object({
    name: z.string().min(1).max(MAX_STRING_LENGTH).describe("Action name"),
    channelId: z.number().int().describe("Id of channel used by action"),
    functionId: z.string().min(1).max(MAX_STRING_LENGTH).describe("Hash id of channel function used by action"),
    codes: freeObject.optional().describe("Object containing named Javascript code sets"),
    desc: z.string().max(MAX_STRING_LENGTH).optional().describe("Action description"),
    parameters: freeObject.optional().describe("Object containing channel-defined action parameters"),
  })
  .strict();
const actionUpdateInput = z.object({ action_id: idParam("Id of action"), body: actionBody }).strict();

const appBody = z
  .object({
    desc: z.string().max(MAX_STRING_LENGTH).optional().describe("App description"),
    name: z.string().max(MAX_STRING_LENGTH).optional().describe("App name"),
  })
  .strict();
const appUpdateInput = z.object({ app_id: idParam("Id of app"), body: appBody }).strict();

const externalCredentialsBody = z
  .object({
    authType: z.enum(["apikey", "basic", "none", "oauth2"]).optional().describe("Authentication type"),
    channel_id: z.string().max(MAX_STRING_LENGTH).optional().describe("Id of channel"),
    credentials: freeObject.optional().describe("Credentials payload"),
    name: z.string().max(MAX_STRING_LENGTH).optional().describe("App external credentials api name"),
  })
  .strict();
const externalCredentialsUpdateInput = z
  .object({ channel_id: idParam("Id of Channel"), body: externalCredentialsBody })
  .strict();

const ruleBody = z
  .object({
    actionIds: z.string().max(MAX_STRING_LENGTH).optional().describe("Comma separated action ids"),
    description: z.string().max(MAX_STRING_LENGTH).optional().describe("Rule description"),
    name: z.string().max(MAX_STRING_LENGTH).optional().describe("Rule name"),
    status: z.enum(["active", "inactive"]).optional(),
    triggerIds: z.string().max(MAX_STRING_LENGTH).optional().describe("Comma separated trigger ids"),
  })
  .strict();
const ruleUpdateInput = z.object({ rule_id: idParam("Id of rule"), body: ruleBody }).strict();

const channelBody = z
  .object({
    description: z.string().max(MAX_STRING_LENGTH).optional().describe("Channel description"),
    functions: z.array(freeObject).max(MAX_ARRAY_LENGTH).optional().describe("Functions of the channel"),
    id: z.string().max(MAX_STRING_LENGTH).optional().describe("Id of channel"),
    name: z.string().max(MAX_STRING_LENGTH).optional().describe("Channel name"),
    type: freeObject.optional().describe("Type of channel: public or private"),
  })
  .strict();
const channelUpdateInput = z
  .object({ channel_id: idParam("Id of Channel"), body: channelBody.describe("Channel information") })
  .strict();

const functionBody = z
  .object({
    apiType: z.enum(["Internal", "REST", "SDK"]).optional(),
    desc: z.string().max(MAX_STRING_LENGTH).optional().describe("Function description"),
    endpoint: z.string().max(MAX_STRING_LENGTH).optional().describe("Function endpoint"),
    httpMethod: z.enum(["DELETE", "GET", "PATCH", "POST"]).optional(),
    name: z.string().max(MAX_STRING_LENGTH).optional().describe("Function name"),
    requestParameters: z.array(freeObject).max(MAX_ARRAY_LENGTH).optional(),
    responseFormat: z.enum(["Html", "Json", "Text", "Xml"]).optional(),
    type: z.enum(["action", "trigger"]).optional(),
  })
  .strict();
const channelFunctionCreateInput = z
  .object({
    channel_id: idParam("Id of Channel"),
    body: functionBody.describe("Channel Function information"),
  })
  .strict();

const orgBody = z
  .object({
    name: z.string().min(1).max(MAX_STRING_LENGTH).describe("Org name"),
    desc: z.string().max(MAX_STRING_LENGTH).optional().describe("Org description"),
    type: z.string().max(MAX_STRING_LENGTH).optional().describe("Org type"),
  })
  .strict();

const triggerBody = z
  .object({
    name: z.string().min(1).max(MAX_STRING_LENGTH).describe("Trigger name"),
    channelId: z.number().int().describe("Id of channel used by trigger"),
    functionId: z.string().min(1).max(MAX_STRING_LENGTH).describe("Hash id of channel function used by trigger"),
    codes: freeObject.optional().describe("Object containing named Javascript code sets"),
    desc: z.string().max(MAX_STRING_LENGTH).optional().describe("Trigger description"),
    parameters: freeObject.optional().describe("Object containing channel-defined trigger parameters"),
  })
  .strict();
const triggerUpdateInput = z
  .object({ trigger_id: idParam("Id of Trigger"), body: triggerBody })
  .strict();

const appUserBody = z
  .object({
    config: freeObject.optional().describe("User-defined app user configuration"),
    name: z.string().max(MAX_STRING_LENGTH).optional().describe("Display name of App User"),
    password: z.string().max(MAX_STRING_LENGTH).optional().describe("App User password"),
  })
  .strict();
const appUserUpdateInput = z.object({ user_id: idParam("Id of user"), body: appUserBody }).strict();

const adminUserBody = z
  .object({
    email: z.string().max(MAX_STRING_LENGTH).optional().describe("Admin User email address"),
    password: z.string().max(MAX_STRING_LENGTH).optional().describe("Admin User password"),
    type: z.enum(["admin", "guest"]).optional(),
  })
  .strict();
const adminUserUpdateInput = z
  .object({ user_id: idParam("Id of user"), body: adminUserBody })
  .strict();

const userChannelAssignInput = z
  .object({
    user_id: idParam("Id of user"),
    channel_id: z.string().min(1).max(MAX_PATH_PARAM_LENGTH).describe("Id of Channel, sent as the JSON string body"),
  })
  .strict();

const authenticateInput = z
  .object({ user_id: idParam("Id of User"), channel_id: idParam("Id of Channel") })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecret(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertSafeJson(input);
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

/** Static metadata of a tool, independent of the bound client. */
interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A tool factory: binds one operation to a concrete client. */
type ToolFactory = (client: RitcClient) => McpTool;

function defineTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta,
  inputSchema: Schema,
  execute: (client: RitcClient, parsed: z.infer<Schema>) => Promise<unknown>
): ToolFactory {
  return (client) => ({
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, (parsed) => execute(client, parsed)),
  });
}

function asInitialData(value: Record<string, unknown> | undefined): RuleGroupRunInput | undefined {
  return value === undefined ? undefined : (value as RuleGroupRunInput);
}

const TOOL_DEFINITIONS: readonly ToolFactory[] = [
  defineTool(
    { name: "list_actions", description: "List actions in the app.", method: "GET", path: "/actions", operationId: "listActions" },
    emptyInput,
    async (client) => client.listActions()
  ),
  defineTool(
    { name: "add_action", description: "Create a new action.", method: "POST", path: "/actions", operationId: "addAction" },
    actionBody,
    async (client, parsed) => client.addAction(parsed)
  ),
  defineTool(
    { name: "remove_action", description: "Delete an action by id.", method: "DELETE", path: "/actions/{action_id}", operationId: "removeAction" },
    actionIdInput,
    async (client, parsed) => client.removeAction(parsed.action_id)
  ),
  defineTool(
    { name: "get_action", description: "Get detailed information about an action.", method: "GET", path: "/actions/{action_id}", operationId: "getAction" },
    actionIdInput,
    async (client, parsed) => client.getAction(parsed.action_id)
  ),
  defineTool(
    { name: "update_action", description: "Update information about a specific action.", method: "PATCH", path: "/actions/{action_id}", operationId: "updateAction" },
    actionUpdateInput,
    async (client, parsed) => client.updateAction(parsed.action_id, parsed.body)
  ),
  defineTool(
    { name: "admin", description: "Ping the server root admin endpoint.", method: "GET", path: "/admin", operationId: "admin" },
    emptyInput,
    async (client) => client.admin()
  ),
  defineTool(
    { name: "log_in_ritc", description: "Log a message through the Ritc admin API.", method: "POST", path: "/admin/log", operationId: "logInRitc" },
    logInput,
    async (client, parsed) => client.logInRitc(parsed.payload as JsonObject)
  ),
  defineTool(
    { name: "ping_ritc", description: "Ping the server to check that Ritc is up.", method: "GET", path: "/admin/ping", operationId: "pingRitc" },
    emptyInput,
    async (client) => client.pingRitc()
  ),
  defineTool(
    { name: "list_apps", description: "Get apps information for the organisation.", method: "GET", path: "/apps", operationId: "listApps" },
    emptyInput,
    async (client) => client.listApps()
  ),
  defineTool(
    { name: "add_app", description: "Create a new app.", method: "POST", path: "/apps", operationId: "addApp" },
    appBody,
    async (client, parsed) => client.addApp(parsed)
  ),
  defineTool(
    { name: "list_app_channels", description: "Get app channels of the logged-in user.", method: "GET", path: "/apps/channels/users", operationId: "listAppChannels" },
    emptyInput,
    async (client) => client.listAppChannels()
  ),
  defineTool(
    { name: "list_app_channel_users", description: "Get users of a specified channel.", method: "GET", path: "/apps/channels/{channel_id}/users", operationId: "listAppChannelUsers" },
    channelIdInput,
    async (client, parsed) => client.listAppChannelUsers(parsed.channel_id)
  ),
  defineTool(
    { name: "get_app_channel_user", description: "Get one user of a specified channel.", method: "GET", path: "/apps/channels/{channel_id}/users/{user_id}", operationId: "getAppChannelUser" },
    channelUserInput,
    async (client, parsed) => client.getAppChannelUser(parsed.channel_id, parsed.user_id)
  ),
  defineTool(
    { name: "add_app_channel_user", description: "Assign a user to a channel in the app.", method: "POST", path: "/apps/channels/{channel_id}/users/{user_id}", operationId: "addAppChannelUser" },
    channelUserInput,
    async (client, parsed) => client.addAppChannelUser(parsed.channel_id, parsed.user_id)
  ),
  defineTool(
    { name: "list_channel_external_credentials", description: "Get external credentials of app channels.", method: "GET", path: "/apps/ext/api/credentials", operationId: "listChannelExternalCredentials" },
    emptyInput,
    async (client) => client.listChannelExternalCredentials()
  ),
  defineTool(
    { name: "add_channel_external_credentials", description: "Create new external credentials for a channel.", method: "POST", path: "/apps/ext/api/credentials", operationId: "addChannelExternalCredentials" },
    externalCredentialsBody,
    async (client, parsed) => client.addChannelExternalCredentials(parsed)
  ),
  defineTool(
    { name: "remove_channel_external_credentials", description: "Delete credentials for a channel.", method: "DELETE", path: "/apps/ext/api/credentials/{channel_id}", operationId: "removeChannelExternalCredentials" },
    channelIdInput,
    async (client, parsed) => client.removeChannelExternalCredentials(parsed.channel_id)
  ),
  defineTool(
    { name: "get_channel_external_credentials", description: "Get credentials for a channel in an app.", method: "GET", path: "/apps/ext/api/credentials/{channel_id}", operationId: "getChannelExternalCredentials" },
    channelIdInput,
    async (client, parsed) => client.getChannelExternalCredentials(parsed.channel_id)
  ),
  defineTool(
    { name: "update_channel_external_credentials", description: "Update credentials for a channel.", method: "PATCH", path: "/apps/ext/api/credentials/{channel_id}", operationId: "updateChannelExternalCredentials" },
    externalCredentialsUpdateInput,
    async (client, parsed) => client.updateChannelExternalCredentials(parsed.channel_id, parsed.body)
  ),
  defineTool(
    { name: "run_rule_group", description: "Run a specified rule group in the app.", method: "POST", path: "/apps/rulegroup/run/{rule_id_list}", operationId: "runRuleGroup" },
    runGroupInput,
    async (client, parsed) =>
      client.runRuleGroup(parsed.rule_id_list, {
        breakWhenRuleFires: parsed.break_when_rule_fires,
        body: asInitialData(parsed.initial_data),
      })
  ),
  defineTool(
    { name: "run_app", description: "Run the active app rules.", method: "POST", path: "/apps/rules/run", operationId: "runApp" },
    runAppInput,
    async (client, parsed) =>
      client.runApp({
        breakWhenRuleFires: parsed.break_when_rule_fires,
        body: asInitialData(parsed.initial_data),
      })
  ),
  defineTool(
    { name: "remove_app", description: "Delete an app by id.", method: "DELETE", path: "/apps/{app_id}", operationId: "removeApp" },
    appIdInput,
    async (client, parsed) => client.removeApp(parsed.app_id)
  ),
  defineTool(
    { name: "get_app", description: "Get app information.", method: "GET", path: "/apps/{app_id}", operationId: "getApp" },
    appIdInput,
    async (client, parsed) => client.getApp(parsed.app_id)
  ),
  defineTool(
    { name: "update_app", description: "Update an app.", method: "PATCH", path: "/apps/{app_id}", operationId: "updateApp" },
    appUpdateInput,
    async (client, parsed) => client.updateApp(parsed.app_id, parsed.body)
  ),
];

const TOOL_DEFINITIONS_PART_2: readonly ToolFactory[] = [
  defineTool(
    { name: "list_channels", description: "Retrieve channels available to the logged-in user.", method: "GET", path: "/channels", operationId: "listChannels" },
    emptyInput,
    async (client) => client.listChannels()
  ),
  defineTool(
    { name: "add_channel", description: "Create a channel.", method: "POST", path: "/channels", operationId: "addChannel" },
    channelBody,
    async (client, parsed) => client.addChannel(parsed)
  ),
  defineTool(
    { name: "list_anonymous_channels", description: "Retrieve channels available to an anonymous user.", method: "GET", path: "/channels/anonymous", operationId: "listAnonymousChannels" },
    emptyInput,
    async (client) => client.listAnonymousChannels()
  ),
  defineTool(
    { name: "remove_channel", description: "Delete a channel.", method: "DELETE", path: "/channels/{channel_id}", operationId: "removeChannel" },
    channelIdInput,
    async (client, parsed) => client.removeChannel(parsed.channel_id)
  ),
  defineTool(
    { name: "get_channel", description: "Get channel information.", method: "GET", path: "/channels/{channel_id}", operationId: "getChannel" },
    channelIdInput,
    async (client, parsed) => client.getChannel(parsed.channel_id)
  ),
  defineTool(
    { name: "update_channel", description: "Update a channel.", method: "PATCH", path: "/channels/{channel_id}", operationId: "updateChannel" },
    channelUpdateInput,
    async (client, parsed) => client.updateChannel(parsed.channel_id, parsed.body)
  ),
  defineTool(
    { name: "list_channel_functions", description: "Retrieve the functions of a channel.", method: "GET", path: "/channels/{channel_id}/functions", operationId: "listChannelFunctions" },
    channelIdInput,
    async (client, parsed) => client.listChannelFunctions(parsed.channel_id)
  ),
  defineTool(
    { name: "add_channel_function", description: "Create a channel function.", method: "POST", path: "/channels/{channel_id}/functions", operationId: "addChannelFunction" },
    channelFunctionCreateInput,
    async (client, parsed) => client.addChannelFunction(parsed.channel_id, parsed.body)
  ),
  defineTool(
    { name: "get_channel_function", description: "Get channel function information.", method: "GET", path: "/channels/{channel_id}/functions/{function_id}", operationId: "getChannelFunction" },
    channelFunctionInput,
    async (client, parsed) => client.getChannelFunction(parsed.channel_id, parsed.function_id)
  ),
  defineTool(
    { name: "add_organization", description: "Create an org.", method: "POST", path: "/orgs", operationId: "addOrganization" },
    orgBody,
    async (client, parsed) => client.addOrganization(parsed)
  ),
  defineTool(
    { name: "get_my_organization", description: "Get org information for the current user.", method: "GET", path: "/orgs/me", operationId: "getMyOrganization" },
    emptyInput,
    async (client) => client.getMyOrganization()
  ),
  defineTool(
    { name: "list_rules", description: "List rules in the app.", method: "GET", path: "/rules", operationId: "listRules" },
    emptyInput,
    async (client) => client.listRules()
  ),
  defineTool(
    { name: "add_rule", description: "Create a new rule.", method: "POST", path: "/rules", operationId: "addRule" },
    ruleBody,
    async (client, parsed) => client.addRule(parsed)
  ),
  defineTool(
    { name: "remove_rule", description: "Delete a rule.", method: "DELETE", path: "/rules/{rule_id}", operationId: "removeRule" },
    ruleIdInput,
    async (client, parsed) => client.removeRule(parsed.rule_id)
  ),
  defineTool(
    { name: "get_rule", description: "Get a rule.", method: "GET", path: "/rules/{rule_id}", operationId: "getRule" },
    ruleIdInput,
    async (client, parsed) => client.getRule(parsed.rule_id)
  ),
  defineTool(
    { name: "update_rule", description: "Update information about a specific rule.", method: "PATCH", path: "/rules/{rule_id}", operationId: "updateRule" },
    ruleUpdateInput,
    async (client, parsed) => client.updateRule(parsed.rule_id, parsed.body)
  ),
  defineTool(
    { name: "run_rule", description: "Run a single rule.", method: "POST", path: "/rules/{rule_id}/run", operationId: "runRule" },
    runRuleInput,
    async (client, parsed) => client.runRule(parsed.rule_id, asInitialData(parsed.initial_data))
  ),
  defineTool(
    { name: "list_triggers", description: "List triggers in an app.", method: "GET", path: "/triggers", operationId: "listTriggers" },
    emptyInput,
    async (client) => client.listTriggers()
  ),
  defineTool(
    { name: "add_trigger", description: "Create a new trigger in an app.", method: "POST", path: "/triggers", operationId: "addTrigger" },
    triggerBody,
    async (client, parsed) => client.addTrigger(parsed)
  ),
  defineTool(
    { name: "remove_trigger", description: "Delete a trigger.", method: "DELETE", path: "/triggers/{trigger_id}", operationId: "removeTrigger" },
    triggerIdInput,
    async (client, parsed) => client.removeTrigger(parsed.trigger_id)
  ),
  defineTool(
    { name: "get_trigger", description: "Get a trigger.", method: "GET", path: "/triggers/{trigger_id}", operationId: "getTrigger" },
    triggerIdInput,
    async (client, parsed) => client.getTrigger(parsed.trigger_id)
  ),
  defineTool(
    { name: "update_trigger", description: "Update a trigger.", method: "PATCH", path: "/triggers/{trigger_id}", operationId: "updateTrigger" },
    triggerUpdateInput,
    async (client, parsed) => client.updateTrigger(parsed.trigger_id, parsed.body)
  ),
];

const TOOL_DEFINITIONS_PART_3: readonly ToolFactory[] = [
  defineTool(
    { name: "list_app_users", description: "List app users.", method: "GET", path: "/users", operationId: "listAppUsers" },
    emptyInput,
    async (client) => client.listAppUsers()
  ),
  defineTool(
    { name: "add_app_user", description: "Create a new app user.", method: "POST", path: "/users", operationId: "addAppUser" },
    appUserBody,
    async (client, parsed) => client.addAppUser(parsed)
  ),
  defineTool(
    { name: "list_admin_users", description: "List admin users.", method: "GET", path: "/users/admin", operationId: "listAdminUsers" },
    emptyInput,
    async (client) => client.listAdminUsers()
  ),
  defineTool(
    { name: "add_admin_user", description: "Create a new admin user.", method: "POST", path: "/users/admin", operationId: "addAdminUser" },
    adminUserBody,
    async (client, parsed) => client.addAdminUser(parsed)
  ),
  defineTool(
    { name: "remove_admin_user", description: "Remove an admin user.", method: "DELETE", path: "/users/admin/{user_id}", operationId: "removeAdminUser" },
    adminUserIdInput,
    async (client, parsed) => client.removeAdminUser(parsed.user_id)
  ),
  defineTool(
    { name: "get_admin_user", description: "Get an admin user.", method: "GET", path: "/users/admin/{user_id}", operationId: "getAdminUser" },
    adminUserIdInput,
    async (client, parsed) => client.getAdminUser(parsed.user_id)
  ),
  defineTool(
    { name: "update_admin_user", description: "Update information about an admin user.", method: "PATCH", path: "/users/admin/{user_id}", operationId: "updateAdminUser" },
    adminUserUpdateInput,
    async (client, parsed) => client.updateAdminUser(parsed.user_id, parsed.body)
  ),
  defineTool(
    { name: "authenticate_app_user_for_channel", description: "Authenticate a user for a channel and return the authorize URL.", method: "POST", path: "/users/authenticate/{user_id}/channel/{channel_id}", operationId: "authenticateAppUserForChannel" },
    authenticateInput,
    async (client, parsed) => client.authenticateAppUserForChannel(parsed.user_id, parsed.channel_id)
  ),
  defineTool(
    { name: "remove_app_user", description: "Remove a user.", method: "DELETE", path: "/users/{user_id}", operationId: "removeAppUser" },
    userIdInput,
    async (client, parsed) => client.removeAppUser(parsed.user_id)
  ),
  defineTool(
    { name: "get_app_user", description: "Get an app user.", method: "GET", path: "/users/{user_id}", operationId: "getAppUser" },
    userIdInput,
    async (client, parsed) => client.getAppUser(parsed.user_id)
  ),
  defineTool(
    { name: "update_app_user", description: "Update information about an app user.", method: "PATCH", path: "/users/{user_id}", operationId: "updateAppUser" },
    appUserUpdateInput,
    async (client, parsed) => client.updateAppUser(parsed.user_id, parsed.body)
  ),
  defineTool(
    { name: "list_app_user_channels", description: "Channels available to a user.", method: "GET", path: "/users/{user_id}/channels", operationId: "listAppUserChannels" },
    userIdInput,
    async (client, parsed) => client.listAppUserChannels(parsed.user_id)
  ),
  defineTool(
    { name: "add_app_user_to_channel", description: "Assign a channel to a user.", method: "POST", path: "/users/{user_id}/channels", operationId: "addAppUserToChannel" },
    userChannelAssignInput,
    async (client, parsed) => client.addAppUserToChannel(parsed.user_id, parsed.channel_id)
  ),
  defineTool(
    { name: "remove_app_user_from_channel", description: "Remove a user channel assignment.", method: "DELETE", path: "/users/{user_id}/channels/{channel_id}", operationId: "removeAppUserFromChannel" },
    userChannelInput,
    async (client, parsed) => client.removeAppUserFromChannel(parsed.user_id, parsed.channel_id)
  ),
  defineTool(
    { name: "get_app_user_channel", description: "Get a user channel.", method: "GET", path: "/users/{user_id}/channels/{channel_id}", operationId: "getAppUserChannel" },
    userChannelInput,
    async (client, parsed) => client.getAppUserChannel(parsed.user_id, parsed.channel_id)
  ),
  defineTool(
    { name: "list_app_user_rules", description: "Rules applying to a user.", method: "GET", path: "/users/{user_id}/rules", operationId: "listAppUserRules" },
    userIdInput,
    async (client, parsed) => client.listAppUserRules(parsed.user_id)
  ),
  defineTool(
    { name: "remove_app_user_from_rule", description: "Remove a rule from a user.", method: "DELETE", path: "/users/{user_id}/rules/{rule_id}", operationId: "removeAppUserFromRule" },
    userRuleInput,
    async (client, parsed) => client.removeAppUserFromRule(parsed.user_id, parsed.rule_id)
  ),
  defineTool(
    { name: "get_app_user_rule", description: "Get a rule of a user.", method: "GET", path: "/users/{user_id}/rules/{rule_id}", operationId: "getAppUserRule" },
    userRuleInput,
    async (client, parsed) => client.getAppUserRule(parsed.user_id, parsed.rule_id)
  ),
  defineTool(
    { name: "add_app_user_to_rule", description: "Assign a user to a rule.", method: "POST", path: "/users/{user_id}/rules/{rule_id}", operationId: "addAppUserToRule" },
    userRuleInput,
    async (client, parsed) => client.addAppUserToRule(parsed.user_id, parsed.rule_id)
  ),
  defineTool(
    { name: "run_rule_for_app_user", description: "Run a rule for a user.", method: "POST", path: "/users/{user_id}/rules/{rule_id}/run", operationId: "runRuleForAppUser" },
    userRuleInput,
    async (client, parsed) => client.runRuleForAppUser(parsed.user_id, parsed.rule_id)
  ),
];

const ALL_TOOL_DEFINITIONS: readonly ToolFactory[] = [
  ...TOOL_DEFINITIONS,
  ...TOOL_DEFINITIONS_PART_2,
  ...TOOL_DEFINITIONS_PART_3,
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RitcClient): readonly McpTool[] {
  return ALL_TOOL_DEFINITIONS.map((factory) => factory(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RitcClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecret(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RitcClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RitcClient());
