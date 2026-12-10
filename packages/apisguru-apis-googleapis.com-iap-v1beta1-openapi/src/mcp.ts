import { z } from "zod";
import {
  ApiError,
  IapClient,
  type ClientOptions,
  type GetIamPolicyRequest,
  type Policy,
  type SetIamPolicyRequest,
  type SystemParams,
  type TestIamPermissionsRequest,
  type TestIamPermissionsResponse,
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

/** Semantic MCP server exposing every operation of the IAP API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-iap-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const systemParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
    key: z.string().min(1).optional().describe("API key identifying your project."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Arbitrary string used for quota purposes (max 40 characters)."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
  })
  .strict()
  .describe("Standard Google API system query parameters.");

const resourceSchema = z
  .string()
  .min(1)
  .describe(
    "REQUIRED: The IAP protected resource, e.g. projects/{project}/iap_web or projects/{project}/iap_web/appengine-{app}."
  );

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    condition: exprSchema.optional(),
    members: z.array(z.string()).optional(),
    role: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceSchema,
    body: z
      .object({ options: z.object({ requestedPolicyVersion: z.number().int().optional() }).strict().optional() })
      .strict()
      .optional()
      .describe("GetIamPolicyRequest payload."),
    params: systemParamsSchema.optional(),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceSchema,
    body: z
      .object({ policy: policySchema.optional() })
      .strict()
      .describe("SetIamPolicyRequest payload; `policy` replaces the existing policy."),
    params: systemParamsSchema.optional(),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceSchema,
    body: z
      .object({ permissions: z.array(z.string()).optional() })
      .strict()
      .optional()
      .describe("TestIamPermissionsRequest payload."),
    params: systemParamsSchema.optional(),
  })
  .strict();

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
export function createMcpTools(client: IapClient): readonly McpTool[] {
  return [
    {
      name: "iap_get_iam_policy",
      description:
        "Gets the access control policy for an Identity-Aware Proxy protected resource (POST /v1beta1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "iap.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(
            parsed.resource,
            (parsed.body ?? {}) as GetIamPolicyRequest,
            (parsed.params ?? {}) as SystemParams
          )
        ),
    },
    {
      name: "iap_set_iam_policy",
      description:
        "Sets the access control policy for an Identity-Aware Proxy protected resource, replacing any existing policy (POST /v1beta1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "iap.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(
            parsed.resource,
            (parsed.body ?? {}) as SetIamPolicyRequest,
            (parsed.params ?? {}) as SystemParams
          )
        ),
    },
    {
      name: "iap_test_iam_permissions",
      description:
        "Returns permissions that a caller has on an Identity-Aware Proxy protected resource (POST /v1beta1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "iap.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(
            parsed.resource,
            (parsed.body ?? {}) as TestIamPermissionsRequest,
            (parsed.params ?? {}) as SystemParams
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IapClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IapClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IapClient());

export type { ClientOptions };
