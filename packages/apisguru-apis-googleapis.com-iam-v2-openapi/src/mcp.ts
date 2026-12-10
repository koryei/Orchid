import { z } from "zod";
import {
  ApiError,
  IamClient,
  type GoogleIamV2ListPoliciesResponse,
  type GoogleIamV2Policy,
  type GoogleLongrunningOperation,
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

/** Semantic MCP server exposing every operation of the IAM v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-iam-v2-openapi";
const SERVER_VERSION = "v2";

/**
 * Resource name accepted by the API, e.g.
 * `policies/cloudresourcemanager.googleapis.com%2Fprojects%2Fmy-project/denypolicies/my-policy`.
 *
 * Slashes, percent-encoded separators, dots, dashes and underscores are allowed;
 * traversal sequences, backslashes and CRLF are rejected.
 */
const resourceName: (label: string) => z.ZodType<string> = (label) =>
  z
    .string()
    .min(1)
    .max(1024)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._%~:/@-]*$/,
      `${label} must be a plain Google resource name (no backslashes, CRLF or traversal)`
    )
    .refine((value) => !value.includes(".."), `${label} must not contain traversal sequences`)
    .describe(label);

/** Fields shared by every operation of the OpenAPI document. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key of the calling project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier, at most 40 characters."),
  upload_protocol: z.string().optional().describe('Upload protocol (e.g. "raw", "multipart").'),
  uploadType: z.string().optional().describe('Legacy upload protocol (e.g. "media", "multipart").'),
} as const;

const commonQuery = z.object(commonQueryShape).strict().optional();

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const denyRuleSchema = z
  .object({
    deniedPrincipals: z.array(z.string()).optional(),
    exceptionPrincipals: z.array(z.string()).optional(),
    deniedPermissions: z.array(z.string()).optional(),
    exceptionPermissions: z.array(z.string()).optional(),
    denialCondition: exprSchema.optional(),
  })
  .strict();

const policyRuleSchema = z
  .object({ denyRule: denyRuleSchema.optional(), description: z.string().max(256).optional() })
  .strict();

const policySchema = z
  .object({
    name: z.string().optional(),
    uid: z.string().optional(),
    kind: z.string().optional(),
    displayName: z.string().max(63).optional(),
    annotations: z.record(z.string()).optional(),
    etag: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    deleteTime: z.string().optional(),
    rules: z.array(policyRuleSchema).optional(),
  })
  .strict();

const nameSchema = z.object({ name: resourceName("name"), query: commonQuery }).strict();

const deleteSchema = z
  .object({
    name: resourceName("name"),
    etag: z.string().optional().describe("Expected etag; a mismatch fails with 409 ABORTED."),
    query: commonQuery,
  })
  .strict();

const updateSchema = z
  .object({ name: resourceName("name"), policy: policySchema, query: commonQuery })
  .strict();

const listSchema = z
  .object({
    parent: resourceName("parent"),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of policies to return."),
    pageToken: z.string().optional().describe("Token from a previous ListPoliciesResponse."),
    query: commonQuery,
  })
  .strict();

const createSchema = z
  .object({
    parent: resourceName("parent"),
    policy: policySchema,
    policyId: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-z][a-z0-9.-]*$/, "policyId must start lowercase and contain [a-z0-9.-]")
      .optional()
      .describe("ID of the policy, becoming the last component of its resource name."),
    query: commonQuery,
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

function toPolicy(input: z.infer<typeof policySchema>): GoogleIamV2Policy {
  return input;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IamClient): readonly McpTool[] {
  return [
    {
      name: "delete_policy",
      description:
        "Permanently delete a deny policy identified by its resource name (DELETE /v2/{name}). An optional etag guards against concurrent modification.",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "iam.policies.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.deletePolicy(parsed.name, parsed.etag, { query: parsed.query })
        ),
    },
    {
      name: "get_operation",
      description:
        "Get the latest state of a long-running operation so its result can be polled (GET /v2/{name}).",
      method: "GET",
      path: "/v2/{name}",
      operationId: "iam.policies.operations.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.getOperation(parsed.name, { query: parsed.query })
        ),
    },
    {
      name: "update_policy",
      description:
        "Update the rules and display name of an existing deny policy using a read-modify-write loop (PUT /v2/{name}).",
      method: "PUT",
      path: "/v2/{name}",
      operationId: "iam.policies.update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.updatePolicy(parsed.name, toPolicy(parsed.policy), { query: parsed.query })
        ),
    },
    {
      name: "list_policies",
      description:
        "Retrieve the policies of the specified kind attached to a resource, returning metadata only (GET /v2/{parent}).",
      method: "GET",
      path: "/v2/{parent}",
      operationId: "iam.policies.listPolicies",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<GoogleIamV2ListPoliciesResponse> =>
          client.listPolicies(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { query: parsed.query }
          )
        ),
    },
    {
      name: "create_policy",
      description:
        "Create a deny policy attached to a resource, optionally choosing its policy ID (POST /v2/{parent}).",
      method: "POST",
      path: "/v2/{parent}",
      operationId: "iam.policies.createPolicy",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.createPolicy(parsed.parent, toPolicy(parsed.policy), parsed.policyId, {
            query: parsed.query,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IamClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IamClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IamClient());
