import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessLevel,
  type AccessPolicy,
  type ClientOptions,
  type ServicePerimeter,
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

/** Semantic MCP server exposing every operation of the Access Context Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-accesscontextmanager-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const googleCommon = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token for this call."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for a partial response."),
  key: z.string().min(1).optional().describe("API key."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier, max 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, e.g. media or multipart."),
};

const accessLevelFormat = z
  .enum(["LEVEL_FORMAT_UNSPECIFIED", "AS_DEFINED", "CEL"])
  .optional()
  .describe("How access levels are rendered: as defined, or all as CEL custom levels.");

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. accessPolicies/{policy_id}/servicePerimeters/{perimeter_id}.");

const parentName = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. accessPolicies/{policy_id} or organizations/{org_id}.");

const pageSize = z.number().int().positive().optional().describe("Maximum number of items to return.");
const pageToken = z.string().min(1).optional().describe("Token for the next page of results.");

const osConstraintSchema = z
  .object({
    minimumVersion: z.string().min(1).optional().describe("Minimum allowed OS version, e.g. 10.5.301."),
    osType: z
      .enum([
        "OS_UNSPECIFIED",
        "DESKTOP_MAC",
        "DESKTOP_WINDOWS",
        "DESKTOP_LINUX",
        "DESKTOP_CHROME_OS",
        "ANDROID",
        "IOS",
      ])
      .optional()
      .describe("Required. The allowed OS type."),
    requireVerifiedChromeOs: z.boolean().optional().describe("Only allow verified Chrome OS devices."),
  })
  .strict();

const devicePolicySchema = z
  .object({
    allowedDeviceManagementLevels: z
      .array(z.enum(["MANAGEMENT_UNSPECIFIED", "NONE", "BASIC", "COMPLETE"]))
      .optional(),
    allowedEncryptionStatuses: z
      .array(z.enum(["ENCRYPTION_UNSPECIFIED", "ENCRYPTION_UNSUPPORTED", "UNENCRYPTED", "ENCRYPTED"]))
      .optional(),
    osConstraints: z.array(osConstraintSchema).optional(),
    requireAdminApproval: z.boolean().optional(),
    requireCorpOwned: z.boolean().optional(),
    requireScreenlock: z.boolean().optional(),
  })
  .strict();

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const conditionSchema = z
  .object({
    devicePolicy: devicePolicySchema.optional(),
    ipSubnetworks: z.array(z.string()).optional(),
    members: z.array(z.string()).optional(),
    negate: z.boolean().optional(),
    regions: z.array(z.string()).optional(),
    requiredAccessLevels: z.array(z.string()).optional(),
  })
  .strict();

const accessLevelBodySchema = z
  .object({
    basic: z
      .object({
        combiningFunction: z.enum(["AND", "OR"]).optional(),
        conditions: z.array(conditionSchema).optional(),
      })
      .strict()
      .optional(),
    custom: z.object({ expr: exprSchema.optional() }).strict().optional(),
    description: z.string().optional(),
    name: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const accessPolicyBodySchema = z
  .object({
    name: z.string().optional().describe("Output only. Resource name of the AccessPolicy."),
    parent: z.string().optional().describe("Required. organizations/{organization_id}."),
    title: z.string().optional().describe("Required. Human readable title."),
  })
  .strict();

const servicePerimeterConfigSchema = z
  .object({
    accessLevels: z.array(z.string()).optional(),
    resources: z.array(z.string()).optional(),
    restrictedServices: z.array(z.string()).optional(),
    unrestrictedServices: z.array(z.string()).optional(),
    vpcAccessibleServices: z
      .object({ allowedServices: z.array(z.string()).optional(), enableRestriction: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

const servicePerimeterBodySchema = z
  .object({
    description: z.string().optional(),
    name: z.string().optional(),
    perimeterType: z.enum(["PERIMETER_TYPE_REGULAR", "PERIMETER_TYPE_BRIDGE"]).optional(),
    status: servicePerimeterConfigSchema.optional(),
    title: z.string().optional(),
  })
  .strict();

const listAccessPoliciesSchema = z
  .object({ ...googleCommon, pageSize, pageToken, parent: parentName.optional() })
  .strict();

const createAccessPolicySchema = z
  .object({ ...googleCommon, body: accessPolicyBodySchema.optional() })
  .strict();

const listAccessLevelsSchema = z
  .object({ ...googleCommon, parent: parentName, accessLevelFormat, pageSize, pageToken })
  .strict();

const createAccessLevelSchema = z
  .object({ ...googleCommon, parent: parentName, body: accessLevelBodySchema.optional() })
  .strict();

const listServicePerimetersSchema = z
  .object({ ...googleCommon, parent: parentName, pageSize, pageToken })
  .strict();

const createServicePerimeterSchema = z
  .object({ ...googleCommon, parent: parentName, body: servicePerimeterBodySchema.optional() })
  .strict();

const getOperationSchema = z.object({ ...googleCommon, name: resourceName, accessLevelFormat }).strict();

const deleteServicePerimeterSchema = z.object({ ...googleCommon, name: resourceName }).strict();

const patchServicePerimeterSchema = z
  .object({
    ...googleCommon,
    name: resourceName,
    updateMask: z.string().min(1).optional().describe("Required. Mask of fields to update."),
    body: servicePerimeterBodySchema.optional(),
  })
  .strict();

type CommonInput = {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
};

function commonQuery(input: CommonInput): Record<string, string | number | boolean | undefined> {
  return {
    "$.xgafv": input.dollarXgafv,
    access_token: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauth_token: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    upload_protocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

function textResult(data: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "access_policies_list",
      description: "List all AccessPolicies under a container (GET /v1beta/accessPolicies).",
      method: "GET",
      path: "/v1beta/accessPolicies",
      operationId: "accesscontextmanager.accessPolicies.list",
      inputSchema: listAccessPoliciesSchema,
      handler: (input) =>
        run(listAccessPoliciesSchema, input, async (parsed) => {
          const { parent, pageSize: size, pageToken: token, ...common } = parsed;
          return client.listAccessPolicies(
            { ...common, parent, pageSize: size, pageToken: token },
            {}
          );
        }),
    },
    {
      name: "access_policies_create",
      description:
        "Create an AccessPolicy for an organization (POST /v1beta/accessPolicies). Fails if the organization already has one.",
      method: "POST",
      path: "/v1beta/accessPolicies",
      operationId: "accesscontextmanager.accessPolicies.create",
      inputSchema: createAccessPolicySchema,
      handler: (input) =>
        run(createAccessPolicySchema, input, async (parsed) => {
          const { body, ...common } = parsed;
          const policy: AccessPolicy = body ?? {};
          return client.createAccessPolicy(policy, common, {});
        }),
    },
    {
      name: "access_levels_list",
      description: "List all access levels of an access policy (GET /v1beta/{parent}/accessLevels).",
      method: "GET",
      path: "/v1beta/{parent}/accessLevels",
      operationId: "accesscontextmanager.accessPolicies.accessLevels.list",
      inputSchema: listAccessLevelsSchema,
      handler: (input) =>
        run(listAccessLevelsSchema, input, async (parsed) => {
          const { parent, accessLevelFormat: format, pageSize: size, pageToken: token, ...common } = parsed;
          return client.listAccessLevels(
            parent,
            { ...common, accessLevelFormat: format, pageSize: size, pageToken: token },
            {}
          );
        }),
    },
    {
      name: "access_levels_create",
      description: "Create an access level in a policy (POST /v1beta/{parent}/accessLevels).",
      method: "POST",
      path: "/v1beta/{parent}/accessLevels",
      operationId: "accesscontextmanager.accessPolicies.accessLevels.create",
      inputSchema: createAccessLevelSchema,
      handler: (input) =>
        run(createAccessLevelSchema, input, async (parsed) => {
          const { parent, body, ...common } = parsed;
          const level: AccessLevel = body ?? {};
          return client.createAccessLevel(parent, level, common, {});
        }),
    },
    {
      name: "service_perimeters_list",
      description: "List all service perimeters of a policy (GET /v1beta/{parent}/servicePerimeters).",
      method: "GET",
      path: "/v1beta/{parent}/servicePerimeters",
      operationId: "accesscontextmanager.accessPolicies.servicePerimeters.list",
      inputSchema: listServicePerimetersSchema,
      handler: (input) =>
        run(listServicePerimetersSchema, input, async (parsed) => {
          const { parent, pageSize: size, pageToken: token, ...common } = parsed;
          return client.listServicePerimeters(parent, { ...common, pageSize: size, pageToken: token }, {});
        }),
    },
    {
      name: "service_perimeters_create",
      description: "Create a service perimeter in a policy (POST /v1beta/{parent}/servicePerimeters).",
      method: "POST",
      path: "/v1beta/{parent}/servicePerimeters",
      operationId: "accesscontextmanager.accessPolicies.servicePerimeters.create",
      inputSchema: createServicePerimeterSchema,
      handler: (input) =>
        run(createServicePerimeterSchema, input, async (parsed) => {
          const { parent, body, ...common } = parsed;
          const perimeter: ServicePerimeter = body ?? {};
          return client.createServicePerimeter(parent, perimeter, common, {});
        }),
    },
    {
      name: "operations_get",
      description: "Get the latest state of a long-running operation (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "accesscontextmanager.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) => {
          const { name, accessLevelFormat: format, ...common } = parsed;
          return client.getOperation(name, { ...common, accessLevelFormat: format }, {});
        }),
    },
    {
      name: "service_perimeters_delete",
      description: "Delete a service perimeter by resource name (DELETE /v1beta/{name}).",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "accesscontextmanager.accessPolicies.servicePerimeters.delete",
      inputSchema: deleteServicePerimeterSchema,
      handler: (input) =>
        run(deleteServicePerimeterSchema, input, async (parsed) => {
          const { name, ...common } = parsed;
          return client.deleteServicePerimeter(name, common, {});
        }),
    },
    {
      name: "service_perimeters_patch",
      description: "Update a service perimeter (PATCH /v1beta/{name}).",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "accesscontextmanager.accessPolicies.servicePerimeters.patch",
      inputSchema: patchServicePerimeterSchema,
      handler: (input) =>
        run(patchServicePerimeterSchema, input, async (parsed) => {
          const { name, updateMask, body, ...common } = parsed;
          const perimeter: ServicePerimeter = body ?? {};
          return client.patchServicePerimeter(name, perimeter, { ...common, updateMask }, {});
        }),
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
