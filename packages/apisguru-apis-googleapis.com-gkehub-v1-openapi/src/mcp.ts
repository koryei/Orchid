import { z } from "zod";
import { ApiError, GkeHubClient, SYSTEM_QUERY_KEYS, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the GKE Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gkehub-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Common Google API system parameters shared by every operation. */
const systemShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for partial response fields"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: z.string().max(40).optional().describe("Quota user for server-side quota"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const nameParam = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/p/locations/l/scopes/s/rbacrolebindings/r");
const parentParam = z.string().min(1).describe("Parent resource name, e.g. projects/p/locations/l");
const resourceParam = z.string().min(1).describe("Resource the IAM policy applies to");
const pageSize = z.number().int().min(0).optional().describe("Maximum number of results to return");
const pageToken = z.string().min(1).optional().describe("Page token from a previous response");
const requestBody = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body as defined by the OpenAPI document");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

interface ToolConfig {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly pathParams: Readonly<Record<string, z.ZodString>>;
  readonly queryShape: Readonly<Record<string, z.ZodTypeAny>>;
  readonly withBody: boolean;
}

function toolName(operationId: string): string {
  return operationId.replace(/\./g, "_");
}

function toRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function collectQuery(source: Record<string, unknown>, keys: readonly string[]): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Build one MCP tool from an OpenAPI operation description. */
export function defineTool(client: GkeHubClient, config: ToolConfig): McpTool {
  const shape: Record<string, z.ZodTypeAny> = {
    ...config.pathParams,
    ...systemShape,
    ...config.queryShape,
  };
  if (config.withBody) {
    shape.body = requestBody;
  }
  const schema = z.object(shape).strict();
  const pathKeys = Object.keys(config.pathParams);
  const queryKeys = [...SYSTEM_QUERY_KEYS, ...Object.keys(config.queryShape)];

  return {
    name: toolName(config.operationId),
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const record = toRecord(parsed.data);
      if (record === null) {
        return errorResult(new Error("Tool input must be an object"));
      }
      const pathParams: Record<string, string> = {};
      for (const key of pathKeys) {
        pathParams[key] = String(record[key]);
      }
      const body = toRecord(record.body);
      try {
        const result = await client.dispatch(
          `${config.method} ${config.path}`,
          {
            pathParams,
            query: collectQuery(record, queryKeys) as never,
            ...(body === null ? {} : { body }),
          }
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

function baseQuery() {
  return {
    filter: z.string().optional().describe("Filter expression (AIP-160)"),
    pageSize,
    pageToken,
  };
}

function createToolList(client: GkeHubClient): readonly McpTool[] {
  const name = { name: nameParam };
  const parent = { parent: parentParam };
  const resource = { resource: resourceParam };
  return [
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.rbacrolebindings.delete",
      method: "DELETE",
      path: "/v1/{name}",
      description: "Deletes a Scope RBACRoleBinding (DELETE /v1/{name}).",
      pathParams: name,
      queryShape: {
        force: z.boolean().optional().describe("Delete all subresources of the Membership as well"),
        requestId: z.string().optional().describe("Unique request ID (UUID) for idempotent retries"),
      },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.rbacrolebindings.get",
      method: "GET",
      path: "/v1/{name}",
      description: "Returns the details of a Scope RBACRoleBinding (GET /v1/{name}).",
      pathParams: name,
      queryShape: {},
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.rbacrolebindings.patch",
      method: "PATCH",
      path: "/v1/{name}",
      description: "Updates a Scope RBACRoleBinding (PATCH /v1/{name}).",
      pathParams: name,
      queryShape: {
        updateMask: z.string().min(1).describe("Fields to be updated"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.list",
      method: "GET",
      path: "/v1/{name}/locations",
      description: "Lists information about the supported locations for this service (GET /v1/{name}/locations).",
      pathParams: name,
      queryShape: baseQuery(),
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.operations.list",
      method: "GET",
      path: "/v1/{name}/operations",
      description: "Lists operations that match the specified filter (GET /v1/{name}/operations).",
      pathParams: name,
      queryShape: baseQuery(),
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.operations.cancel",
      method: "POST",
      path: "/v1/{name}:cancel",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      pathParams: name,
      queryShape: {},
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.memberships.generateConnectManifest",
      method: "GET",
      path: "/v1/{name}:generateConnectManifest",
      description: "Generates the manifest for deployment of the GKE connect agent (GET /v1/{name}:generateConnectManifest).",
      pathParams: name,
      queryShape: {
        imagePullSecretContent: z.string().optional().describe("Image pull secret content for the registry"),
        isUpgrade: z.boolean().optional().describe("Generate resources for upgrade only"),
        namespace: z.string().optional().describe("Namespace for GKE Connect agent resources"),
        proxy: z.string().optional().describe("Proxy URI for the connect agent"),
        registry: z.string().optional().describe("Registry to fetch the connect agent image from"),
        version: z.string().optional().describe("Connect agent version to use"),
      },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.memberships.bindings.list",
      method: "GET",
      path: "/v1/{parent}/bindings",
      description: "Lists MembershipBindings (GET /v1/{parent}/bindings).",
      pathParams: parent,
      queryShape: baseQuery(),
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.memberships.bindings.create",
      method: "POST",
      path: "/v1/{parent}/bindings",
      description: "Creates a MembershipBinding (POST /v1/{parent}/bindings).",
      pathParams: parent,
      queryShape: {
        membershipBindingId: z.string().optional().describe("The ID to use for the MembershipBinding"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.features.list",
      method: "GET",
      path: "/v1/{parent}/features",
      description: "Lists Features in a given project and location (GET /v1/{parent}/features).",
      pathParams: parent,
      queryShape: {
        ...baseQuery(),
        orderBy: z.string().optional().describe("Fields to sort the output by"),
      },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.features.create",
      method: "POST",
      path: "/v1/{parent}/features",
      description: "Adds a new Feature (POST /v1/{parent}/features).",
      pathParams: parent,
      queryShape: {
        featureId: z.string().optional().describe("The ID of the feature to create"),
        requestId: z.string().optional().describe("Unique request ID (UUID) for idempotent retries"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.fleets.list",
      method: "GET",
      path: "/v1/{parent}/fleets",
      description: "Returns all fleets within an organization or project (GET /v1/{parent}/fleets).",
      pathParams: parent,
      queryShape: { pageSize, pageToken },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.fleets.create",
      method: "POST",
      path: "/v1/{parent}/fleets",
      description: "Creates a fleet (POST /v1/{parent}/fleets).",
      pathParams: parent,
      queryShape: {},
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.memberships.list",
      method: "GET",
      path: "/v1/{parent}/memberships",
      description: "Lists Memberships in a given project and location (GET /v1/{parent}/memberships).",
      pathParams: parent,
      queryShape: {
        ...baseQuery(),
        orderBy: z.string().optional().describe("Fields to sort the output by"),
      },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.memberships.create",
      method: "POST",
      path: "/v1/{parent}/memberships",
      description: "Creates a new Membership (POST /v1/{parent}/memberships).",
      pathParams: parent,
      queryShape: {
        membershipId: z.string().optional().describe("Client chosen ID for the membership"),
        requestId: z.string().optional().describe("Unique request ID (UUID) for idempotent retries"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.namespaces.list",
      method: "GET",
      path: "/v1/{parent}/namespaces",
      description: "Lists fleet namespaces (GET /v1/{parent}/namespaces).",
      pathParams: parent,
      queryShape: { pageSize, pageToken },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.namespaces.create",
      method: "POST",
      path: "/v1/{parent}/namespaces",
      description: "Creates a fleet namespace (POST /v1/{parent}/namespaces).",
      pathParams: parent,
      queryShape: {
        scopeNamespaceId: z.string().optional().describe("Client chosen ID for the Namespace"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.rbacrolebindings.list",
      method: "GET",
      path: "/v1/{parent}/rbacrolebindings",
      description: "Lists all Scope RBACRoleBindings (GET /v1/{parent}/rbacrolebindings).",
      pathParams: parent,
      queryShape: { pageSize, pageToken },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.rbacrolebindings.create",
      method: "POST",
      path: "/v1/{parent}/rbacrolebindings",
      description: "Creates a Scope RBACRoleBinding (POST /v1/{parent}/rbacrolebindings).",
      pathParams: parent,
      queryShape: {
        rbacrolebindingId: z.string().optional().describe("Client chosen ID for the RBACRoleBinding"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.list",
      method: "GET",
      path: "/v1/{parent}/scopes",
      description: "Lists Scopes (GET /v1/{parent}/scopes).",
      pathParams: parent,
      queryShape: { pageSize, pageToken },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.create",
      method: "POST",
      path: "/v1/{parent}/scopes",
      description: "Creates a Scope (POST /v1/{parent}/scopes).",
      pathParams: parent,
      queryShape: {
        scopeId: z.string().optional().describe("Client chosen ID for the Scope"),
      },
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.getIamPolicy",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      description: "Gets the access control policy for a resource (GET /v1/{resource}:getIamPolicy).",
      pathParams: resource,
      queryShape: {
        "options.requestedPolicyVersion": z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
      },
      withBody: false,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.setIamPolicy",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      description: "Sets the access control policy on the specified resource (POST /v1/{resource}:setIamPolicy).",
      pathParams: resource,
      queryShape: {},
      withBody: true,
    }),
    defineTool(client, {
      operationId: "gkehub.projects.locations.scopes.testIamPermissions",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      description: "Returns permissions that a caller has on the specified resource (POST /v1/{resource}:testIamPermissions).",
      pathParams: resource,
      queryShape: {},
      withBody: true,
    }),
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GkeHubClient): readonly McpTool[] {
  return createToolList(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GkeHubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GkeHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GkeHubClient());

export type { ClientOptions };
