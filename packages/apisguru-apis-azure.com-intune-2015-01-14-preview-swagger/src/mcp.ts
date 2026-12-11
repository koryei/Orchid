import { z } from "zod";
import { ApiError, IntuneClient, type ClientOptions } from "./client";
import { MAX_JSON_DEPTH, MAX_PATH_PARAM_LENGTH, redactSecrets, safeErrorMessage } from "./security";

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

/** Semantic MCP server exposing every operation of the Intune Resource Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-intune-2015-01-14-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length of free-form string inputs (ReDoS / payload guard). */
const MAX_STRING_LENGTH = 1024;

const ROOT = "/providers/Microsoft.Intune/locations";
const TENANT = `${ROOT}/{hostName}`;
const ANDROID = `${TENANT}/androidPolicies`;
const ANDROID_APPS = `${TENANT}/AndroidPolicies`;
const IOS = `${TENANT}/iosPolicies`;
const POLICY = "{policyName}";
const APP = "{appName}";
const GROUP = "{groupId}";
const DEVICES = `${TENANT}/users/{userName}/devices`;

/**
 * Bounded, separator-free identifier: blocks path traversal, encoded slashes,
 * CRLF header injection, oversized payloads and ReDoS-prone backtracking.
 */
const identifier = (label: string): z.ZodType<string, z.ZodTypeDef, string> =>
  z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine(
      (value) => !/[\\/\u0000-\u001f\u007f]/.test(value),
      `${label} must not contain separators or control characters`
    )
    .refine(
      (value) => !/\.\.|%2e|%2f|%5c/i.test(value.replace(/%25/gi, "")),
      `${label} must not contain path traversal sequences`
    )
    .describe(label);

const hostName = identifier("Location hostName for the tenant");
const policyName = identifier("Unique name for the policy");
const appName = identifier("Application unique name");
const groupId = identifier("Group id targeted by the policy");
const userName = identifier("User name for the tenant");
const deviceName = identifier("Device name");
const apiVersion = z.string().min(1).max(MAX_STRING_LENGTH).optional().describe("Service API version override");
const filter = z.string().min(1).max(MAX_STRING_LENGTH).optional().describe("The filter to apply on the operation");
const top = z.number().int().min(0).max(10_000).optional().describe("Maximum number of results to return");
const select = z.string().min(1).max(MAX_STRING_LENGTH).optional().describe("Select specific fields in the entity");

const listQueryShape = { apiVersion, filter, top, select };
const selectQueryShape = { apiVersion, select };
const versionQueryShape = { apiVersion };

const mamPolicyPropertiesShape = {
  friendlyName: z.string().max(MAX_STRING_LENGTH).optional().describe("Policy friendly name"),
  description: z.string().max(MAX_STRING_LENGTH).optional().describe("Policy description"),
  pin: z.enum(["required", "notRequired"]).optional().describe("PIN requirement"),
  pinNumRetry: z.number().int().min(0).max(100).optional().describe("Number of PIN retries"),
  appSharingFromLevel: z.enum(["none", "policyManagedApps", "allApps"]).optional(),
  appSharingToLevel: z.enum(["none", "policyManagedApps", "allApps"]).optional(),
  authentication: z.enum(["required", "notRequired"]).optional(),
  clipboardSharingLevel: z
    .enum(["blocked", "policyManagedApps", "policyManagedAppsWithPasteIn", "allApps"])
    .optional(),
  dataBackup: z.enum(["allow", "block"]).optional(),
  deviceCompliance: z.enum(["enable", "disable"]).optional(),
  fileSharingSaveAs: z.enum(["allow", "block"]).optional(),
  managedBrowser: z.enum(["required", "notRequired"]).optional(),
  offlineWipeTimeout: z.string().max(64).optional().describe("ISO 8601 duration"),
  accessRecheckOnlineTimeout: z.string().max(64).optional().describe("ISO 8601 duration"),
  accessRecheckOfflineTimeout: z.string().max(64).optional().describe("ISO 8601 duration"),
};

const resourceShape = {
  id: z.string().max(MAX_STRING_LENGTH).optional().describe("Resource Id"),
  location: z.string().max(MAX_STRING_LENGTH).optional().describe("Resource Location"),
  name: z.string().max(MAX_STRING_LENGTH).optional().describe("Resource name"),
  tags: z
    .record(z.string().max(128), z.string().max(MAX_STRING_LENGTH))
    .refine((tags) => Object.keys(tags).length <= 50, "too many resource tags")
    .optional()
    .describe("Resource Tags"),
  type: z.string().max(MAX_STRING_LENGTH).optional().describe("Resource type"),
};

const androidPolicyProperties = z
  .object({
    ...mamPolicyPropertiesShape,
    fileEncryption: z.enum(["required", "notRequired"]).optional(),
    screenCapture: z.enum(["allow", "block"]).optional(),
  })
  .strict();

const iosPolicyProperties = z
  .object({
    ...mamPolicyPropertiesShape,
    fileEncryptionLevel: z
      .enum(["deviceLocked", "deviceLockedExceptFilesOpen", "afterDeviceRestart", "useDeviceSettings"])
      .optional(),
    touchId: z.enum(["enable", "disable"]).optional(),
  })
  .strict();

const androidPolicyBody = z
  .object({ ...resourceShape, properties: androidPolicyProperties.optional() })
  .strict()
  .describe("Android MAM policy payload");

const iosPolicyBody = z
  .object({ ...resourceShape, properties: iosPolicyProperties.optional() })
  .strict()
  .describe("iOS MAM policy payload");

const appOrGroupPayload = z
  .object({
    properties: z
      .object({ url: z.string().min(1).max(MAX_STRING_LENGTH).describe("Application or group identifier url") })
      .strict()
      .optional(),
  })
  .strict()
  .describe("MAM policy app or group id payload");

/** Deepest observed nesting of a JSON-like value (iterative, no recursion). */
function nestingDepth(value: unknown): number {
  let depth = 0;
  let level: unknown[] = [value];
  while (level.length > 0) {
    const next: unknown[] = [];
    for (const item of level) {
      if (item !== null && typeof item === "object") {
        if (Array.isArray(item)) {
          next.push(...item);
        } else {
          next.push(...Object.values(item as Record<string, unknown>));
        }
      }
    }
    if (next.length > 0) {
      depth += 1;
      if (depth > MAX_JSON_DEPTH) {
        return depth;
      }
    }
    level = next;
  }
  return depth;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = safeErrorMessage(error);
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
  if (input !== null && typeof input === "object" && nestingDepth(input) > MAX_JSON_DEPTH) {
    return errorResult(new Error(`Invalid input: exceeds nesting depth ${MAX_JSON_DEPTH}`));
  }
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

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IntuneClient): readonly McpTool[] {
  return [
    defineTool(
      "get_locations",
      "Returns the Intune location for the user tenant from GET /providers/Microsoft.Intune/locations.",
      "GET",
      ROOT,
      "GetLocations",
      z.object(listQueryShape).strict(),
      (p) => client.getLocations(p)
    ),
    defineTool(
      "get_location_by_host_name",
      "Returns the Intune location for the given tenant host name.",
      "GET",
      `${ROOT}/hostName`,
      "GetLocationByHostName",
      z.object(versionQueryShape).strict(),
      (p) => client.getLocationByHostName(p)
    ),
    defineTool(
      "android_get_app_for_mam_policy",
      "Get apps for an AndroidMAMPolicy.",
      "GET",
      `${ANDROID_APPS}/${POLICY}/apps`,
      "Android_GetAppForMAMPolicy",
      z.object({ hostName, policyName, ...listQueryShape }).strict(),
      (p) => client.androidGetAppsForPolicy(p.hostName, p.policyName, p)
    ),
    defineTool(
      "android_get_mam_policies",
      "Returns Intune Android policies.",
      "GET",
      ANDROID,
      "Android_GetMAMPolicies",
      z.object({ hostName, ...listQueryShape }).strict(),
      (p) => client.androidGetPolicies(p.hostName, p)
    ),
    defineTool(
      "android_delete_mam_policy",
      "Delete an Android MAM policy.",
      "DELETE",
      `${ANDROID}/${POLICY}`,
      "Android_DeleteMAMPolicy",
      z.object({ hostName, policyName, ...versionQueryShape }).strict(),
      (p) => client.androidDeletePolicy(p.hostName, p.policyName, p)
    ),
    defineTool(
      "android_get_mam_policy_by_name",
      "Returns the AndroidMAMPolicy with the given name.",
      "GET",
      `${ANDROID}/${POLICY}`,
      "Android_GetMAMPolicyByName",
      z.object({ hostName, policyName, ...selectQueryShape }).strict(),
      (p) => client.androidGetPolicyByName(p.hostName, p.policyName, p)
    ),
    defineTool(
      "android_patch_mam_policy",
      "Patch an AndroidMAMPolicy.",
      "PATCH",
      `${ANDROID}/${POLICY}`,
      "Android_PatchMAMPolicy",
      z.object({ hostName, policyName, body: androidPolicyBody, ...versionQueryShape }).strict(),
      (p) => client.androidPatchPolicy(p.hostName, p.policyName, p.body, p)
    ),
    defineTool(
      "android_create_or_update_mam_policy",
      "Creates or updates an AndroidMAMPolicy.",
      "PUT",
      `${ANDROID}/${POLICY}`,
      "Android_CreateOrUpdateMAMPolicy",
      z.object({ hostName, policyName, body: androidPolicyBody, ...versionQueryShape }).strict(),
      (p) => client.androidCreateOrUpdatePolicy(p.hostName, p.policyName, p.body, p)
    ),
    defineTool(
      "android_delete_app_for_mam_policy",
      "Delete an app from an Android MAM policy.",
      "DELETE",
      `${ANDROID}/${POLICY}/apps/${APP}`,
      "Android_DeleteAppForMAMPolicy",
      z.object({ hostName, policyName, appName, ...versionQueryShape }).strict(),
      (p) => client.androidDeleteApp(p.hostName, p.policyName, p.appName, p)
    ),
    defineTool(
      "android_add_app_for_mam_policy",
      "Add an app to an AndroidMAMPolicy.",
      "PUT",
      `${ANDROID}/${POLICY}/apps/${APP}`,
      "Android_AddAppForMAMPolicy",
      z.object({ hostName, policyName, appName, body: appOrGroupPayload, ...versionQueryShape }).strict(),
      (p) => client.androidAddApp(p.hostName, p.policyName, p.appName, p.body, p)
    ),
    defineTool(
      "android_get_groups_for_mam_policy",
      "Returns groups for a given AndroidMAMPolicy.",
      "GET",
      `${ANDROID}/${POLICY}/groups`,
      "Android_GetGroupsForMAMPolicy",
      z.object({ hostName, policyName, ...versionQueryShape }).strict(),
      (p) => client.androidGetGroups(p.hostName, p.policyName, p)
    ),
    defineTool(
      "android_delete_group_for_mam_policy",
      "Delete a group from an Android MAM policy.",
      "DELETE",
      `${ANDROID}/${POLICY}/groups/${GROUP}`,
      "Android_DeleteGroupForMAMPolicy",
      z.object({ hostName, policyName, groupId, ...versionQueryShape }).strict(),
      (p) => client.androidDeleteGroup(p.hostName, p.policyName, p.groupId, p)
    ),
    defineTool(
      "android_add_group_for_mam_policy",
      "Add a group to an AndroidMAMPolicy.",
      "PUT",
      `${ANDROID}/${POLICY}/groups/${GROUP}`,
      "Android_AddGroupForMAMPolicy",
      z.object({ hostName, policyName, groupId, body: appOrGroupPayload, ...versionQueryShape }).strict(),
      (p) => client.androidAddGroup(p.hostName, p.policyName, p.groupId, p.body, p)
    ),
    defineTool(
      "get_apps",
      "Returns Intune manageable applications.",
      "GET",
      `${TENANT}/apps`,
      "GetApps",
      z.object({ hostName, ...listQueryShape }).strict(),
      (p) => client.getApps(p.hostName, p)
    ),
    defineTool(
      "get_mam_flagged_users",
      "Returns the Intune flagged user collection.",
      "GET",
      `${TENANT}/flaggedUsers`,
      "GetMAMFlaggedUsers",
      z.object({ hostName, ...listQueryShape }).strict(),
      (p) => client.getFlaggedUsers(p.hostName, p)
    ),
    defineTool(
      "get_mam_flagged_user_by_name",
      "Returns Intune flagged user details.",
      "GET",
      `${TENANT}/flaggedUsers/{userName}`,
      "GetMAMFlaggedUserByName",
      z.object({ hostName, userName, ...selectQueryShape }).strict(),
      (p) => client.getFlaggedUserByName(p.hostName, p.userName, p)
    ),
    defineTool(
      "get_mam_user_flagged_enrolled_apps",
      "Returns the Intune flagged enrolled app collection for the user.",
      "GET",
      `${TENANT}/flaggedUsers/{userName}/flaggedEnrolledApps`,
      "GetMAMUserFlaggedEnrolledApps",
      z.object({ hostName, userName, ...listQueryShape }).strict(),
      (p) => client.getFlaggedEnrolledApps(p.hostName, p.userName, p)
    ),
    defineTool(
      "ios_get_mam_policies",
      "Returns Intune iOS policies.",
      "GET",
      IOS,
      "Ios_GetMAMPolicies",
      z.object({ hostName, ...listQueryShape }).strict(),
      (p) => client.iosGetPolicies(p.hostName, p)
    ),
    defineTool(
      "ios_delete_mam_policy",
      "Delete an iOS MAM policy.",
      "DELETE",
      `${IOS}/${POLICY}`,
      "Ios_DeleteMAMPolicy",
      z.object({ hostName, policyName, ...versionQueryShape }).strict(),
      (p) => client.iosDeletePolicy(p.hostName, p.policyName, p)
    ),
    defineTool(
      "ios_get_mam_policy_by_name",
      "Returns the iOS MAM policy with the given name.",
      "GET",
      `${IOS}/${POLICY}`,
      "Ios_GetMAMPolicyByName",
      z.object({ hostName, policyName, ...selectQueryShape }).strict(),
      (p) => client.iosGetPolicyByName(p.hostName, p.policyName, p)
    ),
    defineTool(
      "ios_patch_mam_policy",
      "Patch an iOSMAMPolicy.",
      "PATCH",
      `${IOS}/${POLICY}`,
      "Ios_PatchMAMPolicy",
      z.object({ hostName, policyName, body: iosPolicyBody, ...versionQueryShape }).strict(),
      (p) => client.iosPatchPolicy(p.hostName, p.policyName, p.body, p)
    ),
    defineTool(
      "ios_create_or_update_mam_policy",
      "Creates or updates an iOSMAMPolicy.",
      "PUT",
      `${IOS}/${POLICY}`,
      "Ios_CreateOrUpdateMAMPolicy",
      z.object({ hostName, policyName, body: iosPolicyBody, ...versionQueryShape }).strict(),
      (p) => client.iosCreateOrUpdatePolicy(p.hostName, p.policyName, p.body, p)
    ),
    defineTool(
      "ios_get_app_for_mam_policy",
      "Get apps for an iOSMAMPolicy.",
      "GET",
      `${IOS}/${POLICY}/apps`,
      "Ios_GetAppForMAMPolicy",
      z.object({ hostName, policyName, ...listQueryShape }).strict(),
      (p) => client.iosGetAppsForPolicy(p.hostName, p.policyName, p)
    ),
    defineTool(
      "ios_delete_app_for_mam_policy",
      "Delete an app from an iOS MAM policy.",
      "DELETE",
      `${IOS}/${POLICY}/apps/${APP}`,
      "Ios_DeleteAppForMAMPolicy",
      z.object({ hostName, policyName, appName, ...versionQueryShape }).strict(),
      (p) => client.iosDeleteApp(p.hostName, p.policyName, p.appName, p)
    ),
    defineTool(
      "ios_add_app_for_mam_policy",
      "Add an app to an iOSMAMPolicy.",
      "PUT",
      `${IOS}/${POLICY}/apps/${APP}`,
      "Ios_AddAppForMAMPolicy",
      z.object({ hostName, policyName, appName, body: appOrGroupPayload, ...versionQueryShape }).strict(),
      (p) => client.iosAddApp(p.hostName, p.policyName, p.appName, p.body, p)
    ),
    defineTool(
      "ios_get_groups_for_mam_policy",
      "Returns groups for a given iOSMAMPolicy.",
      "GET",
      `${IOS}/${POLICY}/groups`,
      "Ios_GetGroupsForMAMPolicy",
      z.object({ hostName, policyName, ...versionQueryShape }).strict(),
      (p) => client.iosGetGroups(p.hostName, p.policyName, p)
    ),
    defineTool(
      "ios_delete_group_for_mam_policy",
      "Delete a group from an iOS MAM policy.",
      "DELETE",
      `${IOS}/${POLICY}/groups/${GROUP}`,
      "Ios_DeleteGroupForMAMPolicy",
      z.object({ hostName, policyName, groupId, ...versionQueryShape }).strict(),
      (p) => client.iosDeleteGroup(p.hostName, p.policyName, p.groupId, p)
    ),
    defineTool(
      "ios_add_group_for_mam_policy",
      "Add a group to an iOSMAMPolicy.",
      "PUT",
      `${IOS}/${POLICY}/groups/${GROUP}`,
      "Ios_AddGroupForMAMPolicy",
      z.object({ hostName, policyName, groupId, body: appOrGroupPayload, ...versionQueryShape }).strict(),
      (p) => client.iosAddGroup(p.hostName, p.policyName, p.groupId, p.body, p)
    ),
    defineTool(
      "get_operation_results",
      "Returns Intune operation results.",
      "GET",
      `${TENANT}/operationResults`,
      "GetOperationResults",
      z.object({ hostName, ...listQueryShape }).strict(),
      (p) => client.getOperationResults(p.hostName, p)
    ),
    defineTool(
      "get_mam_statuses",
      "Returns Intune tenant level statuses.",
      "GET",
      `${TENANT}/statuses/default`,
      "GetMAMStatuses",
      z.object({ hostName, ...versionQueryShape }).strict(),
      (p) => client.getStatuses(p.hostName, p)
    ),
    defineTool(
      "get_mam_user_devices",
      "Get devices for a user.",
      "GET",
      DEVICES,
      "GetMAMUserDevices",
      z.object({ hostName, userName, ...listQueryShape }).strict(),
      (p) => client.getUserDevices(p.hostName, p.userName, p)
    ),
    defineTool(
      "get_mam_user_device_by_device_name",
      "Get a unique device for a user.",
      "GET",
      `${DEVICES}/{deviceName}`,
      "GetMAMUserDeviceByDeviceName",
      z.object({ hostName, userName, deviceName, ...selectQueryShape }).strict(),
      (p) => client.getUserDeviceByName(p.hostName, p.userName, p.deviceName, p)
    ),
    defineTool(
      "wipe_mam_user_device",
      "Wipe a device for a user.",
      "POST",
      `${DEVICES}/{deviceName}/wipe`,
      "WipeMAMUserDevice",
      z.object({ hostName, userName, deviceName, ...versionQueryShape }).strict(),
      (p) => client.wipeUserDevice(p.hostName, p.userName, p.deviceName, p)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IntuneClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IntuneClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IntuneClient());

export type { ClientOptions };
