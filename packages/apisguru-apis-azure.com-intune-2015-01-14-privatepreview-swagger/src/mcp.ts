import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MAMPolicyAppIdOrGroupIdPayload,
  type AndroidMAMPolicy,
  type iOSMAMPolicy,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Intune API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger";
const SERVER_VERSION = "2015-01-14-privatepreview";
const ROOT = "/providers/Microsoft.Intune/locations";

const hostName = z.string().min(1).describe("Location hostName for the tenant, e.g. manage.microsoft.com");
const policyName = z.string().min(1).describe("Unique name for the MAM policy");
const appName = z.string().min(1).describe("Application unique name");
const groupId = z.string().min(1).describe("Group id targeted by the policy");
const userName = z.string().min(1).describe("User unique name");
const deviceName = z.string().min(1).describe("Managed device name");

const listQuery = {
  filter: z.string().optional().describe("OData $filter expression applied to the operation"),
  top: z.number().int().positive().optional().describe("OData $top page size"),
  select: z.string().optional().describe("OData $select projection of entity fields"),
};
const selectQuery = { select: z.string().optional().describe("OData $select projection of entity fields") };

const payloadSchema = z
  .object({
    properties: z
      .object({ url: z.string().min(1).describe("ARM URL of the app or group to target") })
      .strict()
      .optional(),
  })
  .strict();

const androidPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        friendlyName: z.string().optional(),
        description: z.string().optional(),
        fileEncryption: z.enum(["required", "notRequired"]).optional(),
        screenCapture: z.enum(["allow", "block"]).optional(),
        pin: z.enum(["required", "notRequired"]).optional(),
        pinNumRetry: z.number().int().optional(),
        deviceCompliance: z.enum(["enable", "disable"]).optional(),
        dataBackup: z.enum(["allow", "block"]).optional(),
        clipboardSharingLevel: z
          .enum(["blocked", "policyManagedApps", "policyManagedAppsWithPasteIn", "allApps"])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const iosPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        friendlyName: z.string().optional(),
        description: z.string().optional(),
        fileEncryptionLevel: z
          .enum(["deviceLocked", "deviceLockedExceptFilesOpen", "afterDeviceRestart", "useDeviceSettings"])
          .optional(),
        touchId: z.enum(["enable", "disable"]).optional(),
        pin: z.enum(["required", "notRequired"]).optional(),
        pinNumRetry: z.number().int().optional(),
        deviceCompliance: z.enum(["enable", "disable"]).optional(),
        dataBackup: z.enum(["allow", "block"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();
const hostSchema = z.object({ hostName }).strict();
const hostListSchema = z.object({ hostName, ...listQuery }).strict();
const policySchema = z.object({ hostName, policyName }).strict();
const policySelectSchema = z.object({ hostName, policyName, ...selectQuery }).strict();
const policyListSchema = z.object({ hostName, policyName, ...listQuery }).strict();
const policyAppSchema = z.object({ hostName, policyName, appName }).strict();
const policyAppBodySchema = z.object({ hostName, policyName, appName, body: payloadSchema }).strict();
const policyGroupSchema = z.object({ hostName, policyName, groupId }).strict();
const policyGroupBodySchema = z.object({ hostName, policyName, groupId, body: payloadSchema }).strict();
const androidPolicyBodySchema = z.object({ hostName, policyName, body: androidPolicySchema }).strict();
const iosPolicyBodySchema = z.object({ hostName, policyName, body: iosPolicySchema }).strict();
const flaggedUserSchema = z.object({ hostName, userName, ...selectQuery }).strict();
const flaggedAppsSchema = z.object({ hostName, userName, ...listQuery }).strict();
const userDevicesSchema = z.object({ hostName, userName, ...listQuery }).strict();
const userDeviceSchema = z.object({ hostName, userName, deviceName, ...selectQuery }).strict();
const userDeviceKeySchema = z.object({ hostName, userName, deviceName }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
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
      name: "intune_get_locations",
      description: "Returns the Intune location collection for the user tenant.",
      method: "GET",
      path: ROOT,
      operationId: "GetLocations",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getLocations()),
    },
    {
      name: "intune_get_location_by_host_name",
      description: "Returns the Intune location for the tenant addressed by host name.",
      method: "GET",
      path: `${ROOT}/hostName`,
      operationId: "GetLocationByHostName",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getLocationByHostName()),
    },
    {
      name: "android_get_app_for_mam_policy",
      description: "Get the apps targeted by an Android MAM policy, with OData paging support.",
      method: "GET",
      path: `${ROOT}/{hostName}/AndroidPolicies/{policyName}/apps`,
      operationId: "Android_GetAppForMAMPolicy",
      inputSchema: policyListSchema,
      handler: (input) =>
        run(policyListSchema, input, async (parsed) =>
          client.androidGetAppForMAMPolicy(parsed.hostName, parsed.policyName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "android_get_mam_policies",
      description: "Returns every Intune Android MAM policy of the tenant.",
      method: "GET",
      path: `${ROOT}/{hostName}/androidPolicies`,
      operationId: "Android_GetMAMPolicies",
      inputSchema: hostListSchema,
      handler: (input) =>
        run(hostListSchema, input, async (parsed) =>
          client.androidGetMAMPolicies(parsed.hostName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "android_delete_mam_policy",
      description: "Deletes the Android MAM policy with the given name.",
      method: "DELETE",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}`,
      operationId: "Android_DeleteMAMPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed) => {
          await client.androidDeleteMAMPolicy(parsed.hostName, parsed.policyName);
        }),
    },
    {
      name: "android_get_mam_policy_by_name",
      description: "Returns the Android MAM policy with the given name.",
      method: "GET",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}`,
      operationId: "Android_GetMAMPolicyByName",
      inputSchema: policySelectSchema,
      handler: (input) =>
        run(policySelectSchema, input, async (parsed) =>
          client.androidGetMAMPolicyByName(parsed.hostName, parsed.policyName, { select: parsed.select })
        ),
    },
    {
      name: "android_patch_mam_policy",
      description: "Patches the settings of an existing Android MAM policy.",
      method: "PATCH",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}`,
      operationId: "Android_PatchMAMPolicy",
      inputSchema: androidPolicyBodySchema,
      handler: (input) =>
        run(androidPolicyBodySchema, input, async (parsed) =>
          client.androidPatchMAMPolicy(parsed.hostName, parsed.policyName, parsed.body as AndroidMAMPolicy)
        ),
    },
    {
      name: "android_create_or_update_mam_policy",
      description: "Creates or replaces the Android MAM policy with the given name.",
      method: "PUT",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}`,
      operationId: "Android_CreateOrUpdateMAMPolicy",
      inputSchema: androidPolicyBodySchema,
      handler: (input) =>
        run(androidPolicyBodySchema, input, async (parsed) =>
          client.androidCreateOrUpdateMAMPolicy(parsed.hostName, parsed.policyName, parsed.body as AndroidMAMPolicy)
        ),
    },
    {
      name: "android_delete_app_for_mam_policy",
      description: "Removes an app from an Android MAM policy.",
      method: "DELETE",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}/apps/{appName}`,
      operationId: "Android_DeleteAppForMAMPolicy",
      inputSchema: policyAppSchema,
      handler: (input) =>
        run(policyAppSchema, input, async (parsed) => {
          await client.androidDeleteAppForMAMPolicy(parsed.hostName, parsed.policyName, parsed.appName);
        }),
    },
    {
      name: "android_add_app_for_mam_policy",
      description: "Adds an app to an Android MAM policy.",
      method: "PUT",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}/apps/{appName}`,
      operationId: "Android_AddAppForMAMPolicy",
      inputSchema: policyAppBodySchema,
      handler: (input) =>
        run(policyAppBodySchema, input, async (parsed) => {
          await client.androidAddAppForMAMPolicy(
            parsed.hostName,
            parsed.policyName,
            parsed.appName,
            parsed.body as MAMPolicyAppIdOrGroupIdPayload
          );
        }),
    },
    {
      name: "android_get_groups_for_mam_policy",
      description: "Returns the groups targeted by an Android MAM policy.",
      method: "GET",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}/groups`,
      operationId: "Android_GetGroupsForMAMPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed) =>
          client.androidGetGroupsForMAMPolicy(parsed.hostName, parsed.policyName)
        ),
    },
    {
      name: "android_delete_group_for_mam_policy",
      description: "Removes a group from an Android MAM policy.",
      method: "DELETE",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}/groups/{groupId}`,
      operationId: "Android_DeleteGroupForMAMPolicy",
      inputSchema: policyGroupSchema,
      handler: (input) =>
        run(policyGroupSchema, input, async (parsed) => {
          await client.androidDeleteGroupForMAMPolicy(parsed.hostName, parsed.policyName, parsed.groupId);
        }),
    },
    {
      name: "android_add_group_for_mam_policy",
      description: "Adds a group to an Android MAM policy.",
      method: "PUT",
      path: `${ROOT}/{hostName}/androidPolicies/{policyName}/groups/{groupId}`,
      operationId: "Android_AddGroupForMAMPolicy",
      inputSchema: policyGroupBodySchema,
      handler: (input) =>
        run(policyGroupBodySchema, input, async (parsed) => {
          await client.androidAddGroupForMAMPolicy(
            parsed.hostName,
            parsed.policyName,
            parsed.groupId,
            parsed.body as MAMPolicyAppIdOrGroupIdPayload
          );
        }),
    },
    {
      name: "intune_get_apps",
      description: "Returns the Intune manageable applications of the tenant.",
      method: "GET",
      path: `${ROOT}/{hostName}/apps`,
      operationId: "GetApps",
      inputSchema: hostListSchema,
      handler: (input) =>
        run(hostListSchema, input, async (parsed) =>
          client.getApps(parsed.hostName, { filter: parsed.filter, top: parsed.top, select: parsed.select })
        ),
    },
    {
      name: "intune_get_flagged_users",
      description: "Returns the Intune flagged user collection with OData paging support.",
      method: "GET",
      path: `${ROOT}/{hostName}/flaggedUsers`,
      operationId: "GetMAMFlaggedUsers",
      inputSchema: hostListSchema,
      handler: (input) =>
        run(hostListSchema, input, async (parsed) =>
          client.getMAMFlaggedUsers(parsed.hostName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "intune_get_flagged_user_by_name",
      description: "Returns the details of a single flagged user.",
      method: "GET",
      path: `${ROOT}/{hostName}/flaggedUsers/{userName}`,
      operationId: "GetMAMFlaggedUserByName",
      inputSchema: flaggedUserSchema,
      handler: (input) =>
        run(flaggedUserSchema, input, async (parsed) =>
          client.getMAMFlaggedUserByName(parsed.hostName, parsed.userName, { select: parsed.select })
        ),
    },
    {
      name: "intune_get_user_flagged_enrolled_apps",
      description: "Returns the flagged enrolled app collection for a user.",
      method: "GET",
      path: `${ROOT}/{hostName}/flaggedUsers/{userName}/flaggedEnrolledApps`,
      operationId: "GetMAMUserFlaggedEnrolledApps",
      inputSchema: flaggedAppsSchema,
      handler: (input) =>
        run(flaggedAppsSchema, input, async (parsed) =>
          client.getMAMUserFlaggedEnrolledApps(parsed.hostName, parsed.userName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "ios_get_mam_policies",
      description: "Returns every Intune iOS MAM policy of the tenant.",
      method: "GET",
      path: `${ROOT}/{hostName}/iosPolicies`,
      operationId: "Ios_GetMAMPolicies",
      inputSchema: hostListSchema,
      handler: (input) =>
        run(hostListSchema, input, async (parsed) =>
          client.iosGetMAMPolicies(parsed.hostName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "ios_delete_mam_policy",
      description: "Deletes the iOS MAM policy with the given name.",
      method: "DELETE",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}`,
      operationId: "Ios_DeleteMAMPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed) => {
          await client.iosDeleteMAMPolicy(parsed.hostName, parsed.policyName);
        }),
    },
    {
      name: "ios_get_mam_policy_by_name",
      description: "Returns the iOS MAM policy with the given name.",
      method: "GET",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}`,
      operationId: "Ios_GetMAMPolicyByName",
      inputSchema: policySelectSchema,
      handler: (input) =>
        run(policySelectSchema, input, async (parsed) =>
          client.iosGetMAMPolicyByName(parsed.hostName, parsed.policyName, { select: parsed.select })
        ),
    },
    {
      name: "ios_patch_mam_policy",
      description: "Patches the settings of an existing iOS MAM policy.",
      method: "PATCH",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}`,
      operationId: "Ios_PatchMAMPolicy",
      inputSchema: iosPolicyBodySchema,
      handler: (input) =>
        run(iosPolicyBodySchema, input, async (parsed) =>
          client.iosPatchMAMPolicy(parsed.hostName, parsed.policyName, parsed.body as iOSMAMPolicy)
        ),
    },
    {
      name: "ios_create_or_update_mam_policy",
      description: "Creates or replaces the iOS MAM policy with the given name.",
      method: "PUT",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}`,
      operationId: "Ios_CreateOrUpdateMAMPolicy",
      inputSchema: iosPolicyBodySchema,
      handler: (input) =>
        run(iosPolicyBodySchema, input, async (parsed) =>
          client.iosCreateOrUpdateMAMPolicy(parsed.hostName, parsed.policyName, parsed.body as iOSMAMPolicy)
        ),
    },
    {
      name: "ios_get_app_for_mam_policy",
      description: "Get the apps targeted by an iOS MAM policy, with OData paging support.",
      method: "GET",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}/apps`,
      operationId: "Ios_GetAppForMAMPolicy",
      inputSchema: policyListSchema,
      handler: (input) =>
        run(policyListSchema, input, async (parsed) =>
          client.iosGetAppForMAMPolicy(parsed.hostName, parsed.policyName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "ios_delete_app_for_mam_policy",
      description: "Removes an app from an iOS MAM policy.",
      method: "DELETE",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}/apps/{appName}`,
      operationId: "Ios_DeleteAppForMAMPolicy",
      inputSchema: policyAppSchema,
      handler: (input) =>
        run(policyAppSchema, input, async (parsed) => {
          await client.iosDeleteAppForMAMPolicy(parsed.hostName, parsed.policyName, parsed.appName);
        }),
    },
    {
      name: "ios_add_app_for_mam_policy",
      description: "Adds an app to an iOS MAM policy.",
      method: "PUT",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}/apps/{appName}`,
      operationId: "Ios_AddAppForMAMPolicy",
      inputSchema: policyAppBodySchema,
      handler: (input) =>
        run(policyAppBodySchema, input, async (parsed) => {
          await client.iosAddAppForMAMPolicy(
            parsed.hostName,
            parsed.policyName,
            parsed.appName,
            parsed.body as MAMPolicyAppIdOrGroupIdPayload
          );
        }),
    },
    {
      name: "ios_get_groups_for_mam_policy",
      description: "Returns the groups targeted by an iOS MAM policy.",
      method: "GET",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}/groups`,
      operationId: "Ios_GetGroupsForMAMPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed) => client.iosGetGroupsForMAMPolicy(parsed.hostName, parsed.policyName)),
    },
    {
      name: "ios_delete_group_for_mam_policy",
      description: "Removes a group from an iOS MAM policy.",
      method: "DELETE",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}/groups/{groupId}`,
      operationId: "Ios_DeleteGroupForMAMPolicy",
      inputSchema: policyGroupSchema,
      handler: (input) =>
        run(policyGroupSchema, input, async (parsed) => {
          await client.iosDeleteGroupForMAMPolicy(parsed.hostName, parsed.policyName, parsed.groupId);
        }),
    },
    {
      name: "ios_add_group_for_mam_policy",
      description: "Adds a group to an iOS MAM policy.",
      method: "PUT",
      path: `${ROOT}/{hostName}/iosPolicies/{policyName}/groups/{groupId}`,
      operationId: "Ios_AddGroupForMAMPolicy",
      inputSchema: policyGroupBodySchema,
      handler: (input) =>
        run(policyGroupBodySchema, input, async (parsed) => {
          await client.iosAddGroupForMAMPolicy(
            parsed.hostName,
            parsed.policyName,
            parsed.groupId,
            parsed.body as MAMPolicyAppIdOrGroupIdPayload
          );
        }),
    },
    {
      name: "intune_get_operation_results",
      description: "Returns the long running operation results for the tenant.",
      method: "GET",
      path: `${ROOT}/{hostName}/operationResults`,
      operationId: "GetOperationResults",
      inputSchema: hostListSchema,
      handler: (input) =>
        run(hostListSchema, input, async (parsed) =>
          client.getOperationResults(parsed.hostName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "intune_get_mam_statuses",
      description: "Returns the Intune tenant level statuses.",
      method: "GET",
      path: `${ROOT}/{hostName}/statuses/default`,
      operationId: "GetMAMStatuses",
      inputSchema: hostSchema,
      handler: (input) => run(hostSchema, input, async (parsed) => client.getMAMStatuses(parsed.hostName)),
    },
    {
      name: "intune_get_user_devices",
      description: "Get the managed devices of a user with OData paging support.",
      method: "GET",
      path: `${ROOT}/{hostName}/users/{userName}/devices`,
      operationId: "GetMAMUserDevices",
      inputSchema: userDevicesSchema,
      handler: (input) =>
        run(userDevicesSchema, input, async (parsed) =>
          client.getMAMUserDevices(parsed.hostName, parsed.userName, {
            filter: parsed.filter,
            top: parsed.top,
            select: parsed.select,
          })
        ),
    },
    {
      name: "intune_get_user_device_by_name",
      description: "Get a unique managed device of a user by device name.",
      method: "GET",
      path: `${ROOT}/{hostName}/users/{userName}/devices/{deviceName}`,
      operationId: "GetMAMUserDeviceByDeviceName",
      inputSchema: userDeviceSchema,
      handler: (input) =>
        run(userDeviceSchema, input, async (parsed) =>
          client.getMAMUserDeviceByDeviceName(parsed.hostName, parsed.userName, parsed.deviceName, {
            select: parsed.select,
          })
        ),
    },
    {
      name: "intune_wipe_user_device",
      description: "Wipes a managed device of a user and returns the wipe operation result.",
      method: "POST",
      path: `${ROOT}/{hostName}/users/{userName}/devices/{deviceName}/wipe`,
      operationId: "WipeMAMUserDevice",
      inputSchema: userDeviceKeySchema,
      handler: (input) =>
        run(userDeviceKeySchema, input, async (parsed) =>
          client.wipeMAMUserDevice(parsed.hostName, parsed.userName, parsed.deviceName)
        ),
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
