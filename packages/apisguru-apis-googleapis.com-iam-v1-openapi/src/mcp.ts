import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the IAM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Validated tool input envelope. */
interface ToolInput {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Options for {@link makeTool}. */
interface ToolConfig {
  operationId: string;
  description: string;
  path?: z.ZodObject<z.ZodRawShape>;
  query?: z.ZodObject<z.ZodRawShape>;
  hasBody?: boolean;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-iam-v1-openapi";
const SERVER_VERSION = "0.0.1";

const ENDPOINTS = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

function textResult(data: unknown): McpToolResult {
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

/** Build one semantic MCP tool bound to an OpenAPI operation. */
function makeTool(client: OrchidClient, config: ToolConfig): McpTool {
  const endpoint = ENDPOINTS.get(config.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId: ${config.operationId}`);
  }
  const shape: z.ZodRawShape = {};
  if (config.path) {
    shape["path"] = config.path;
  }
  if (config.query) {
    shape["query"] = config.query.optional();
  }
  if (config.hasBody) {
    shape["body"] = z.record(z.unknown()).optional();
  }
  const inputSchema = z.object(shape).strict();
  return {
    name: config.operationId.replace(/[.]/g, "_"),
    description: config.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await client.call(config.operationId, parsed.data as ToolInput));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const namePath = z.object({ name: z.string().min(1) }).strict();
const parentPath = z.object({ parent: z.string().min(1) }).strict();
const resourcePath = z.object({ resource: z.string().min(1) }).strict();
const locationPath = z.object({ location: z.string().min(1) }).strict();

const standardQuery = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional(),
    access_token: z.string().optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauth_token: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().optional(),
    upload_protocol: z.string().optional(),
    uploadType: z.string().optional(),
  })
  .strict();

const roleQuery = z
  .object({
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    parent: z.string().optional(),
    showDeleted: z.boolean().optional(),
    view: z.enum(["BASIC", "FULL"]).optional(),
  })
  .strict();

const pagingQuery = z
  .object({
    pageSize: z.number().int().min(0).optional(),
    pageToken: z.string().optional(),
    showDeleted: z.boolean().optional(),
  })
  .strict();

const idQuery = z
  .object({
    workforcePoolId: z.string().optional(),
    workloadIdentityPoolId: z.string().optional(),
    workloadIdentityPoolProviderId: z.string().optional(),
    workloadIdentityPoolProviderKeyId: z.string().optional(),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(client, {
      operationId: "iam.iamPolicies.lintPolicy",
      description: "Lints an IAM policy, validating binding condition expressions.",
      query: standardQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.iamPolicies.queryAuditableServices",
      description: "Returns the services that allow opting into non-default audit logs for a resource.",
      query: standardQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.permissions.queryTestablePermissions",
      description: "Lists every permission that can be tested against a resource.",
      query: standardQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.roles.list",
      description: "Lists every predefined role, or every custom role for a project or organization.",
      query: roleQuery,
    }),
    makeTool(client, {
      operationId: "iam.roles.queryGrantableRoles",
      description: "Lists the roles that can be granted on a Google Cloud resource.",
      query: standardQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.locations.workforcePools.list",
      description: "Lists all non-deleted workforce pools under the specified parent.",
      path: locationPath,
      query: pagingQuery,
    }),
    makeTool(client, {
      operationId: "iam.locations.workforcePools.create",
      description: "Creates a new workforce pool under a location.",
      path: locationPath,
      query: idQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.keys.delete",
      description: "Deletes a service account key by resource name.",
      path: namePath,
      query: z.object({ etag: z.string().optional() }).strict(),
    }),
    makeTool(client, {
      operationId: "iam.roles.get",
      description: "Gets the definition of a role by resource name.",
      path: namePath,
      query: z
        .object({ publicKeyType: z.enum(["TYPE_NONE", "TYPE_X509_PEM_FILE", "TYPE_RAW_PUBLIC_KEY"]).optional() })
        .strict(),
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.patch",
      description: "Patches a service account's mutable fields.",
      path: namePath,
      query: z.object({ updateMask: z.string().optional() }).strict(),
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.update",
      description: "Updates a service account; only display_name can be changed.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.keys.list",
      description: "Lists every service account key for a service account.",
      path: namePath,
      query: z
        .object({ keyTypes: z.array(z.enum(["KEY_TYPE_UNSPECIFIED", "USER_MANAGED", "SYSTEM_MANAGED"])).optional() })
        .strict(),
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.keys.create",
      description: "Creates a service account key.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.keys.upload",
      description: "Uploads a user-managed public key for a service account.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.list",
      description: "Lists every service account that belongs to a project.",
      path: namePath,
      query: pagingQuery,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.create",
      description: "Creates a service account in a project.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.keys.disable",
      description: "Disables a service account key.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.keys.enable",
      description: "Enables a service account key.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.signBlob",
      description: "Signs a blob using the system-managed private key of a service account.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.signJwt",
      description: "Signs a JWT using the system-managed private key of a service account.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.undelete",
      description: "Restores a deleted service account as a last resort.",
      path: namePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.locations.workloadIdentityPools.providers.keys.list",
      description: "Lists all non-deleted workload identity pool provider keys in a project.",
      path: parentPath,
      query: pagingQuery,
    }),
    makeTool(client, {
      operationId: "iam.projects.locations.workloadIdentityPools.providers.keys.create",
      description: "Creates a workload identity pool provider key.",
      path: parentPath,
      query: idQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.locations.workloadIdentityPools.providers.list",
      description: "Lists all non-deleted workload identity pool providers.",
      path: parentPath,
      query: pagingQuery,
    }),
    makeTool(client, {
      operationId: "iam.projects.locations.workloadIdentityPools.providers.create",
      description: "Creates a workload identity pool provider.",
      path: parentPath,
      query: idQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.roles.list",
      description: "Lists predefined roles, or custom roles defined for an organization or project.",
      path: parentPath,
      query: roleQuery,
    }),
    makeTool(client, {
      operationId: "iam.projects.roles.create",
      description: "Creates a new custom role under a project or organization.",
      path: parentPath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.locations.workloadIdentityPools.list",
      description: "Lists all non-deleted workload identity pools in a project.",
      path: parentPath,
      query: pagingQuery,
    }),
    makeTool(client, {
      operationId: "iam.projects.locations.workloadIdentityPools.create",
      description: "Creates a workload identity pool in a project.",
      path: parentPath,
      query: idQuery,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.getIamPolicy",
      description: "Gets the IAM policy attached to a service account.",
      path: resourcePath,
      query: z.object({ "options.requestedPolicyVersion": z.number().int().optional() }).strict(),
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.setIamPolicy",
      description: "Sets the IAM policy attached to a service account.",
      path: resourcePath,
      hasBody: true,
    }),
    makeTool(client, {
      operationId: "iam.projects.serviceAccounts.testIamPermissions",
      description: "Tests whether the caller holds the specified permissions on a service account.",
      path: resourcePath,
      hasBody: true,
    }),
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
