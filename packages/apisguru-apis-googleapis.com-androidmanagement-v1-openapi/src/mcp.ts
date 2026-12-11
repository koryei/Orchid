import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type ClientOptions,
  type Command,
  type Empty,
  type EnrollmentToken,
  type Enterprise,
  type ListDevicesResponse,
  type ListEnrollmentTokensResponse,
  type ListEnterprisesResponse,
  type ListMigrationTokensResponse,
  type ListPoliciesResponse,
  type ListWebAppsResponse,
  type MigrationToken,
  type Operation,
  type ProvisioningInfo,
  type SignupUrl,
  type WebApp,
  type WebToken,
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

/** Semantic MCP server exposing every operation of the Android Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidmanagement-v1-openapi";
const SERVER_VERSION = "0.1.0";

const MAX_NAME_LENGTH = 1024;
const MAX_TOKEN_LENGTH = 4096;
const MAX_BODY_DEPTH = 16;
const MAX_BODY_KEYS = 2048;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "prototype", "constructor"]);

/** True when a resource name contains a traversal or control-character segment. */
function isUnsafeResourceName(value: string): boolean {
  if (/[\u0000-\u001f\u007f\\]/.test(value)) {
    return true;
  }
  return value.split("/").some((segment) => {
    const decoded = segment.replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
    return decoded === "" || decoded === "." || decoded === ".." || /[\\/]/.test(decoded);
  });
}

/** Maximum nesting depth of a JSON-like value, measured iteratively. */
function measureDepth(value: unknown): number {
  let max = 0;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    if (current.depth > max) {
      max = current.depth;
    }
    if (current.node === null || typeof current.node !== "object") {
      continue;
    }
    if (Array.isArray(current.node)) {
      for (const item of current.node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
    } else {
      for (const entry of Object.values(current.node as Record<string, unknown>)) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    }
  }
  return max;
}

/** Count keys and detect prototype-polluting property names. */
function inspectObject(root: unknown): { keys: number; polluted: boolean } {
  let keys = 0;
  let polluted = false;
  const seen = new Set<object>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (seen.has(node as object)) {
      continue;
    }
    seen.add(node as object);
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push(item);
      }
      continue;
    }
    for (const key of Object.keys(node as Record<string, unknown>)) {
      keys += 1;
      if (FORBIDDEN_KEYS.has(key)) {
        polluted = true;
      }
      stack.push((node as Record<string, unknown>)[key]);
    }
  }
  return { keys, polluted };
}

function resourceNameSchema(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !isUnsafeResourceName(value), { message: "Resource name contains an unsafe path segment" })
    .describe(description);
}

const parentSchema = resourceNameSchema("Enterprise name in the form enterprises/{enterpriseId}");

const pageFields = {
  pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of results to return"),
  pageToken: z.string().min(1).max(MAX_TOKEN_LENGTH).optional().describe("Token identifying the next page of results"),
};

const boundedString = (max: number) => z.string().max(max);

const jsonObject = z
  .preprocess((raw) => {
    const { keys, polluted } = inspectObject(raw);
    if (polluted) {
      throw new Error("Prototype-polluting key rejected");
    }
    if (keys > MAX_BODY_KEYS) {
      throw new Error("Payload contains too many keys");
    }
    if (measureDepth(raw) > MAX_BODY_DEPTH) {
      throw new Error("Payload nesting depth exceeded");
    }
    return raw;
  }, z.record(z.unknown()))
  .describe("JSON request body");

const enterprisesListSchema = z
  .object({
    projectId: boundedString(256).min(1).optional().describe("Cloud project ID of the EMM managing the enterprises"),
    view: z.enum(["ENTERPRISE_VIEW_UNSPECIFIED", "BASIC"]).optional().describe("Which Enterprise fields to return"),
    ...pageFields,
  })
  .strict();

const enterprisesCreateSchema = z
  .object({
    body: jsonObject.describe("Enterprise resource to create"),
    agreementAccepted: z.boolean().optional().describe("Whether the admin accepted the managed Google Play agreement"),
    enterpriseToken: boundedString(MAX_TOKEN_LENGTH).min(1).optional().describe("Enterprise token appended to the callback URL"),
    projectId: boundedString(256).min(1).optional().describe("Cloud project ID that will own the enterprise"),
    signupUrlName: boundedString(MAX_NAME_LENGTH).min(1).optional().describe("Name of the SignupUrl used to sign up"),
  })
  .strict();

const signupUrlsCreateSchema = z
  .object({
    callbackUrl: boundedString(2048).min(1).optional().describe("URL the admin is redirected to after creating an enterprise"),
    projectId: boundedString(256).min(1).optional().describe("Cloud project ID that will own the enterprise"),
  })
  .strict();

const webAppsDeleteSchema = z
  .object({
    name: resourceNameSchema("Web app name: enterprises/{enterpriseId}/webApps/{packageName}"),
    wipeDataFlags: z
      .array(z.enum(["WIPE_DATA_FLAG_UNSPECIFIED", "PRESERVE_RESET_PROTECTION_DATA", "WIPE_EXTERNAL_STORAGE"]))
      .max(3)
      .optional()
      .describe("Flags controlling the device wiping behavior"),
    wipeReasonMessage: z.string().max(200).optional().describe("Short message shown to the user before wiping"),
  })
  .strict();

const provisioningInfoGetSchema = z
  .object({
    name: resourceNameSchema("The provisioning info identifier: provisioningInfo/{provisioning_info}"),
    filter: boundedString(1024).optional().describe("The standard list filter"),
    ...pageFields,
  })
  .strict();

const webAppsPatchSchema = z
  .object({
    name: resourceNameSchema("Web app name: enterprises/{enterpriseId}/webApps/{packageName}"),
    body: jsonObject.describe("WebApp fields to update"),
    updateMask: boundedString(1024).optional().describe("Field mask of the fields to update"),
  })
  .strict();

const operationsCancelSchema = z
  .object({
    name: resourceNameSchema("The name of the operation resource to cancel"),
  })
  .strict();

const devicesIssueCommandSchema = z
  .object({
    name: resourceNameSchema("Device name: enterprises/{enterpriseId}/devices/{deviceId}"),
    body: jsonObject.describe("Command to issue to the device"),
  })
  .strict();

const devicesListSchema = z.object({ parent: parentSchema, ...pageFields }).strict();
const enrollmentTokensListSchema = z.object({ parent: parentSchema, ...pageFields }).strict();
const enrollmentTokensCreateSchema = z
  .object({ parent: parentSchema, body: jsonObject.describe("EnrollmentToken to create") })
  .strict();
const migrationTokensListSchema = z.object({ parent: parentSchema, ...pageFields }).strict();
const migrationTokensCreateSchema = z
  .object({ parent: parentSchema, body: jsonObject.describe("MigrationToken to create") })
  .strict();
const policiesListSchema = z.object({ parent: parentSchema, ...pageFields }).strict();
const webAppsListSchema = z.object({ parent: parentSchema, ...pageFields }).strict();
const webAppsCreateSchema = z.object({ parent: parentSchema, body: jsonObject.describe("WebApp to create") }).strict();
const webTokensCreateSchema = z.object({ parent: parentSchema, body: jsonObject.describe("WebToken to create") }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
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
      name: "enterprises_list",
      description: "List EMM-managed enterprises (BASIC fields only) via GET /v1/enterprises.",
      method: "GET",
      path: "/v1/enterprises",
      operationId: "androidmanagement.enterprises.list",
      inputSchema: enterprisesListSchema,
      handler: (input) =>
        run(enterprisesListSchema, input, async (parsed): Promise<ListEnterprisesResponse> =>
          client.enterprisesList(parsed)
        ),
    },
    {
      name: "enterprises_create",
      description: "Create an enterprise as the final step of the enterprise signup flow via POST /v1/enterprises.",
      method: "POST",
      path: "/v1/enterprises",
      operationId: "androidmanagement.enterprises.create",
      inputSchema: enterprisesCreateSchema,
      handler: (input) =>
        run(enterprisesCreateSchema, input, async (parsed): Promise<Enterprise> =>
          client.enterprisesCreate(parsed.body as Enterprise, parsed)
        ),
    },
    {
      name: "signup_urls_create",
      description: "Create an enterprise signup URL via POST /v1/signupUrls.",
      method: "POST",
      path: "/v1/signupUrls",
      operationId: "androidmanagement.signupUrls.create",
      inputSchema: signupUrlsCreateSchema,
      handler: (input) =>
        run(signupUrlsCreateSchema, input, async (parsed): Promise<SignupUrl> => client.signupUrlsCreate(parsed)),
    },
    {
      name: "web_apps_delete",
      description: "Delete a web app via DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "androidmanagement.enterprises.webApps.delete",
      inputSchema: webAppsDeleteSchema,
      handler: (input) =>
        run(webAppsDeleteSchema, input, async (parsed): Promise<Empty> =>
          client.webAppsDelete(parsed.name, parsed)
        ),
    },
    {
      name: "provisioning_info_get",
      description: "Get device provisioning information by the identifier from the sign-in URL via GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "androidmanagement.provisioningInfo.get",
      inputSchema: provisioningInfoGetSchema,
      handler: (input) =>
        run(provisioningInfoGetSchema, input, async (parsed): Promise<ProvisioningInfo> =>
          client.provisioningInfoGet(parsed.name, parsed)
        ),
    },
    {
      name: "web_apps_patch",
      description: "Update a web app via PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "androidmanagement.enterprises.webApps.patch",
      inputSchema: webAppsPatchSchema,
      handler: (input) =>
        run(webAppsPatchSchema, input, async (parsed): Promise<WebApp> =>
          client.webAppsPatch(parsed.name, parsed.body as WebApp, parsed)
        ),
    },
    {
      name: "operations_cancel",
      description: "Start asynchronous cancellation of a long-running device operation via POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "androidmanagement.enterprises.devices.operations.cancel",
      inputSchema: operationsCancelSchema,
      handler: (input) =>
        run(operationsCancelSchema, input, async (parsed): Promise<Empty> => client.operationsCancel(parsed.name)),
    },
    {
      name: "devices_issue_command",
      description: "Issue a command to a device via POST /v1/{name}:issueCommand.",
      method: "POST",
      path: "/v1/{name}:issueCommand",
      operationId: "androidmanagement.enterprises.devices.issueCommand",
      inputSchema: devicesIssueCommandSchema,
      handler: (input) =>
        run(devicesIssueCommandSchema, input, async (parsed): Promise<Operation> =>
          client.devicesIssueCommand(parsed.name, parsed.body as Command)
        ),
    },
    {
      name: "devices_list",
      description: "List devices for an enterprise via GET /v1/{parent}/devices.",
      method: "GET",
      path: "/v1/{parent}/devices",
      operationId: "androidmanagement.enterprises.devices.list",
      inputSchema: devicesListSchema,
      handler: (input) =>
        run(devicesListSchema, input, async (parsed): Promise<ListDevicesResponse> =>
          client.devicesList(parsed.parent, parsed)
        ),
    },
    {
      name: "enrollment_tokens_list",
      description: "List active, unexpired enrollment tokens for an enterprise via GET /v1/{parent}/enrollmentTokens.",
      method: "GET",
      path: "/v1/{parent}/enrollmentTokens",
      operationId: "androidmanagement.enterprises.enrollmentTokens.list",
      inputSchema: enrollmentTokensListSchema,
      handler: (input) =>
        run(enrollmentTokensListSchema, input, async (parsed): Promise<ListEnrollmentTokensResponse> =>
          client.enrollmentTokensList(parsed.parent, parsed)
        ),
    },
    {
      name: "enrollment_tokens_create",
      description: "Create an enrollment token for an enterprise via POST /v1/{parent}/enrollmentTokens.",
      method: "POST",
      path: "/v1/{parent}/enrollmentTokens",
      operationId: "androidmanagement.enterprises.enrollmentTokens.create",
      inputSchema: enrollmentTokensCreateSchema,
      handler: (input) =>
        run(enrollmentTokensCreateSchema, input, async (parsed): Promise<EnrollmentToken> =>
          client.enrollmentTokensCreate(parsed.parent, parsed.body as EnrollmentToken)
        ),
    },
    {
      name: "migration_tokens_list",
      description: "List migration tokens via GET /v1/{parent}/migrationTokens.",
      method: "GET",
      path: "/v1/{parent}/migrationTokens",
      operationId: "androidmanagement.enterprises.migrationTokens.list",
      inputSchema: migrationTokensListSchema,
      handler: (input) =>
        run(migrationTokensListSchema, input, async (parsed): Promise<ListMigrationTokensResponse> =>
          client.migrationTokensList(parsed.parent, parsed)
        ),
    },
    {
      name: "migration_tokens_create",
      description: "Create a migration token to migrate a device to Android Management API via POST /v1/{parent}/migrationTokens.",
      method: "POST",
      path: "/v1/{parent}/migrationTokens",
      operationId: "androidmanagement.enterprises.migrationTokens.create",
      inputSchema: migrationTokensCreateSchema,
      handler: (input) =>
        run(migrationTokensCreateSchema, input, async (parsed): Promise<MigrationToken> =>
          client.migrationTokensCreate(parsed.parent, parsed.body as MigrationToken)
        ),
    },
    {
      name: "policies_list",
      description: "List policies for an enterprise via GET /v1/{parent}/policies.",
      method: "GET",
      path: "/v1/{parent}/policies",
      operationId: "androidmanagement.enterprises.policies.list",
      inputSchema: policiesListSchema,
      handler: (input) =>
        run(policiesListSchema, input, async (parsed): Promise<ListPoliciesResponse> =>
          client.policiesList(parsed.parent, parsed)
        ),
    },
    {
      name: "web_apps_list",
      description: "List web apps for an enterprise via GET /v1/{parent}/webApps.",
      method: "GET",
      path: "/v1/{parent}/webApps",
      operationId: "androidmanagement.enterprises.webApps.list",
      inputSchema: webAppsListSchema,
      handler: (input) =>
        run(webAppsListSchema, input, async (parsed): Promise<ListWebAppsResponse> =>
          client.webAppsList(parsed.parent, parsed)
        ),
    },
    {
      name: "web_apps_create",
      description: "Create a web app via POST /v1/{parent}/webApps.",
      method: "POST",
      path: "/v1/{parent}/webApps",
      operationId: "androidmanagement.enterprises.webApps.create",
      inputSchema: webAppsCreateSchema,
      handler: (input) =>
        run(webAppsCreateSchema, input, async (parsed): Promise<WebApp> =>
          client.webAppsCreate(parsed.parent, parsed.body as WebApp)
        ),
    },
    {
      name: "web_tokens_create",
      description: "Create a web token for the embeddable managed Google Play web UI via POST /v1/{parent}/webTokens.",
      method: "POST",
      path: "/v1/{parent}/webTokens",
      operationId: "androidmanagement.enterprises.webTokens.create",
      inputSchema: webTokensCreateSchema,
      handler: (input) =>
        run(webTokensCreateSchema, input, async (parsed): Promise<WebToken> =>
          client.webTokensCreate(parsed.parent, parsed.body as WebToken)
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
