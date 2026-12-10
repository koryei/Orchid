import { z } from "zod";
import { ApiError, OrgPolicyClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Organization Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-orgpolicy-v2-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = (label: string) =>
  z
    .string()
    .min(1)
    .describe(label)
    .refine((value) => !value.split("/").includes(".."), "Path traversal is not allowed");

const googleRequestSchema = z
  .object({
    dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return indented response"),
    quotaUser: z.string().max(40).optional().describe("Quota identifier for the request"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict()
  .describe("Common Google system query parameters");

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .passthrough();

const stringValuesSchema = z
  .object({
    allowedValues: z.array(z.string()).optional(),
    deniedValues: z.array(z.string()).optional(),
  })
  .passthrough();

const ruleSchema = z
  .object({
    allowAll: z.boolean().optional(),
    condition: exprSchema.optional(),
    denyAll: z.boolean().optional(),
    enforce: z.boolean().optional(),
    values: stringValuesSchema.optional(),
  })
  .passthrough();

const policySpecSchema = z
  .object({
    etag: z.string().optional(),
    inheritFromParent: z.boolean().optional(),
    reset: z.boolean().optional(),
    rules: z.array(ruleSchema).optional(),
    updateTime: z.string().optional(),
  })
  .passthrough();

const policySchema = z
  .object({
    alternate: z
      .object({ launch: z.string().optional(), spec: policySpecSchema.optional() })
      .passthrough()
      .optional(),
    dryRunSpec: policySpecSchema.optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    spec: policySpecSchema.optional(),
  })
  .passthrough()
  .describe("Organization policy payload");

const customConstraintSchema = z
  .object({
    actionType: z.enum(["ACTION_TYPE_UNSPECIFIED", "ALLOW", "DENY"]).optional(),
    condition: z.string().optional(),
    description: z.string().optional(),
    displayName: z.string().optional(),
    methodTypes: z
      .array(z.enum(["METHOD_TYPE_UNSPECIFIED", "CREATE", "UPDATE", "DELETE"]))
      .optional(),
    name: z.string().optional(),
    resourceTypes: z.array(z.string()).optional(),
    updateTime: z.string().optional(),
  })
  .passthrough()
  .describe("Custom constraint payload");

const nameWithRequestSchema = z
  .object({
    name: resourceName("Resource name of the policy"),
    request: googleRequestSchema.optional(),
  })
  .strict();

const deleteSchema = z
  .object({
    name: resourceName("Name of the policy to delete"),
    etag: z.string().optional().describe("Current etag; deletion is aborted when it does not match"),
    request: googleRequestSchema.optional(),
  })
  .strict();

const patchSchema = z
  .object({
    name: resourceName("Immutable resource name of the policy"),
    updateMask: z.string().optional().describe("Field mask of the fields to overwrite"),
    body: policySchema.optional(),
    request: googleRequestSchema.optional(),
  })
  .strict();

const listSchema = (parentLabel: string, entityLabel: string) =>
  z
    .object({
      parent: resourceName(parentLabel),
      pageSize: z
        .number()
        .int()
        .optional()
        .describe(`Maximum number of ${entityLabel} per page (currently ignored by the server)`),
      pageToken: z.string().optional().describe("Token of the page to retrieve"),
      request: googleRequestSchema.optional(),
    })
    .strict();

const constraintsSchema = listSchema("Parent resource, e.g. projects/123", "constraints");
const customConstraintsSchema = listSchema("Organization resource, e.g. organizations/456", "custom constraints");
const policiesSchema = listSchema("Parent resource, e.g. folders/789", "policies");

const createCustomConstraintSchema = z
  .object({
    parent: resourceName("Organization resource, e.g. organizations/456"),
    body: customConstraintSchema,
    request: googleRequestSchema.optional(),
  })
  .strict();

const createPolicySchema = z
  .object({
    parent: resourceName("Parent resource, e.g. projects/123"),
    body: policySchema,
    request: googleRequestSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  return { content: [{ type: "text", text: data === undefined ? "null" : JSON.stringify(data) }] };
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrgPolicyClient): readonly McpTool[] {
  return [
    {
      name: "orgpolicy_policies_delete",
      description:
        "Deletes an organization policy from DELETE /v2/{name}; an etag mismatch aborts the deletion.",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "orgpolicy.projects.policies.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.deletePolicy({ name: parsed.name, etag: parsed.etag, request: parsed.request })
        ),
    },
    {
      name: "orgpolicy_policies_get",
      description: "Gets the organization policy set on a resource from GET /v2/{name}.",
      method: "GET",
      path: "/v2/{name}",
      operationId: "orgpolicy.projects.policies.get",
      inputSchema: nameWithRequestSchema,
      handler: (input) =>
        run(nameWithRequestSchema, input, async (parsed) =>
          client.getPolicy({ name: parsed.name, request: parsed.request })
        ),
    },
    {
      name: "orgpolicy_policies_patch",
      description:
        "Updates an organization policy with PATCH /v2/{name}, fully overwriting the supplied fields.",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "orgpolicy.projects.policies.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) =>
          client.patchPolicy({
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: parsed.body,
            request: parsed.request,
          })
        ),
    },
    {
      name: "orgpolicy_policies_get_effective_policy",
      description:
        "Computes the effective policy of a resource by merging the hierarchy from GET /v2/{name}:getEffectivePolicy.",
      method: "GET",
      path: "/v2/{name}:getEffectivePolicy",
      operationId: "orgpolicy.projects.policies.getEffectivePolicy",
      inputSchema: nameWithRequestSchema,
      handler: (input) =>
        run(nameWithRequestSchema, input, async (parsed) =>
          client.getEffectivePolicy({ name: parsed.name, request: parsed.request })
        ),
    },
    {
      name: "orgpolicy_constraints_list",
      description: "Lists the constraints applicable to a resource from GET /v2/{parent}/constraints.",
      method: "GET",
      path: "/v2/{parent}/constraints",
      operationId: "orgpolicy.projects.constraints.list",
      inputSchema: constraintsSchema,
      handler: (input) =>
        run(constraintsSchema, input, async (parsed) =>
          client.listConstraints({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            request: parsed.request,
          })
        ),
    },
    {
      name: "orgpolicy_custom_constraints_list",
      description:
        "Lists the custom constraints defined on an organization from GET /v2/{parent}/customConstraints.",
      method: "GET",
      path: "/v2/{parent}/customConstraints",
      operationId: "orgpolicy.organizations.customConstraints.list",
      inputSchema: customConstraintsSchema,
      handler: (input) =>
        run(customConstraintsSchema, input, async (parsed) =>
          client.listCustomConstraints({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            request: parsed.request,
          })
        ),
    },
    {
      name: "orgpolicy_custom_constraints_create",
      description:
        "Creates a custom constraint on an organization with POST /v2/{parent}/customConstraints.",
      method: "POST",
      path: "/v2/{parent}/customConstraints",
      operationId: "orgpolicy.organizations.customConstraints.create",
      inputSchema: createCustomConstraintSchema,
      handler: (input) =>
        run(createCustomConstraintSchema, input, async (parsed) =>
          client.createCustomConstraint({
            parent: parsed.parent,
            body: parsed.body,
            request: parsed.request,
          })
        ),
    },
    {
      name: "orgpolicy_policies_list",
      description: "Lists the policies set on a resource from GET /v2/{parent}/policies.",
      method: "GET",
      path: "/v2/{parent}/policies",
      operationId: "orgpolicy.projects.policies.list",
      inputSchema: policiesSchema,
      handler: (input) =>
        run(policiesSchema, input, async (parsed) =>
          client.listPolicies({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            request: parsed.request,
          })
        ),
    },
    {
      name: "orgpolicy_policies_create",
      description: "Creates an organization policy with POST /v2/{parent}/policies.",
      method: "POST",
      path: "/v2/{parent}/policies",
      operationId: "orgpolicy.projects.policies.create",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(createPolicySchema, input, async (parsed) =>
          client.createPolicy({ parent: parsed.parent, body: parsed.body, request: parsed.request })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrgPolicyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrgPolicyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrgPolicyClient());

export type { ClientOptions };
