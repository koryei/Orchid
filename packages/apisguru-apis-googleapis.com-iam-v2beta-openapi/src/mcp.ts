import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type GoogleIamV2betaPolicy,
  type GoogleIamV2betaPolicyRule,
  type GoogleLongrunningOperation,
  type GoogleTypeExpr,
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

/** Semantic MCP server exposing every operation of the IAM v2beta API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-iam-v2beta-openapi";
const SERVER_VERSION = "0.0.1";

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const denyRuleSchema = z
  .object({
    denialCondition: exprSchema.optional(),
    deniedPermissions: z.array(z.string()).optional(),
    deniedPrincipals: z.array(z.string()).optional(),
    exceptionPermissions: z.array(z.string()).optional(),
    exceptionPrincipals: z.array(z.string()).optional(),
  })
  .strict();

const policyRuleSchema = z
  .object({
    denyRule: denyRuleSchema.optional(),
    description: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    annotations: z.record(z.string()).optional(),
    createTime: z.string().optional(),
    deleteTime: z.string().optional(),
    displayName: z.string().optional(),
    etag: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    rules: z.array(policyRuleSchema).optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const commonSchema = z
  .object({
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauth_token: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().optional(),
    uploadType: z.string().optional(),
    upload_protocol: z.string().optional(),
    access_token: z.string().optional(),
    "$.xgafv": z.enum(["1", "2"]).optional(),
  })
  .strict();

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Required. Resource name of the policy or operation."),
    common: commonSchema.optional(),
  })
  .strict();

const deleteSchema = z
  .object({
    name: z.string().min(1).describe("Required. The resource name of the policy to delete."),
    etag: z
      .string()
      .optional()
      .describe("Optional. Expected etag; a mismatch fails with 409 ABORTED."),
    common: commonSchema.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    name: z.string().min(1).describe("Immutable. The resource name of the policy to update."),
    policy: policySchema.describe("The policy body with the rules and display name to write."),
    common: commonSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. Resource the policy is attached to, e.g. policies/{attachment}/denypolicies."),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
    common: commonSchema.optional(),
  })
  .strict();

const createSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Resource the policy will be attached to."),
    policy: policySchema.describe("The policy body to create."),
    policyId: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-z][a-z0-9.-]*$/, "policyId must start with a lowercase letter")
      .optional()
      .describe("The ID used as the final component of the policy resource name."),
    common: commonSchema.optional(),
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

function toPolicy(value: z.infer<typeof policySchema>): GoogleIamV2betaPolicy {
  const rules = value.rules?.map((rule): GoogleIamV2betaPolicyRule => {
    const out: GoogleIamV2betaPolicyRule = {};
    if (rule.description !== undefined) out.description = rule.description;
    if (rule.denyRule !== undefined) {
      const deny = rule.denyRule;
      const condition = deny.denialCondition;
      const expr: GoogleTypeExpr | undefined =
        condition === undefined ? undefined : { ...condition };
      out.denyRule = {
        ...(expr === undefined ? {} : { denialCondition: expr }),
        ...(deny.deniedPermissions === undefined ? {} : { deniedPermissions: deny.deniedPermissions }),
        ...(deny.deniedPrincipals === undefined ? {} : { deniedPrincipals: deny.deniedPrincipals }),
        ...(deny.exceptionPermissions === undefined
          ? {}
          : { exceptionPermissions: deny.exceptionPermissions }),
        ...(deny.exceptionPrincipals === undefined
          ? {}
          : { exceptionPrincipals: deny.exceptionPrincipals }),
      };
    }
    return out;
  });
  const policy: GoogleIamV2betaPolicy = {};
  if (value.annotations !== undefined) policy.annotations = value.annotations;
  if (value.displayName !== undefined) policy.displayName = value.displayName;
  if (value.etag !== undefined) policy.etag = value.etag;
  if (value.name !== undefined) policy.name = value.name;
  if (rules !== undefined) policy.rules = rules;
  if (value.uid !== undefined) policy.uid = value.uid;
  return policy;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "iam_policies_delete",
      description:
        "Deletes a policy permanently (DELETE /v2beta/{name}). Optionally fails unless the etag matches.",
      method: "DELETE",
      path: "/v2beta/{name}",
      operationId: "iam.policies.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.deletePolicy(
            parsed.name,
            { etag: parsed.etag },
            { common: parsed.common }
          )
        ),
    },
    {
      name: "iam_policies_operations_get",
      description:
        "Gets the latest state of a long-running operation (GET /v2beta/{name}) so callers can poll results.",
      method: "GET",
      path: "/v2beta/{name}",
      operationId: "iam.policies.operations.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.getOperation(parsed.name, { common: parsed.common })
        ),
    },
    {
      name: "iam_policies_update",
      description:
        "Updates a policy's rules and display name (PUT /v2beta/{name}); use a read-modify-write loop to avoid conflicts.",
      method: "PUT",
      path: "/v2beta/{name}",
      operationId: "iam.policies.update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.updatePolicy(parsed.name, toPolicy(parsed.policy), { common: parsed.common })
        ),
    },
    {
      name: "iam_policies_list",
      description:
        "Retrieves metadata for the policies of a given kind attached to a resource (GET /v2beta/{parent}).",
      method: "GET",
      path: "/v2beta/{parent}",
      operationId: "iam.policies.listPolicies",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listPolicies(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { common: parsed.common }
          )
        ),
    },
    {
      name: "iam_policies_create",
      description: "Creates a policy under a resource (POST /v2beta/{parent}).",
      method: "POST",
      path: "/v2beta/{parent}",
      operationId: "iam.policies.createPolicy",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.createPolicy(
            parsed.parent,
            toPolicy(parsed.policy),
            { policyId: parsed.policyId },
            { common: parsed.common }
          )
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
