import { z } from "zod";
import {
  ApiError,
  PoliciesClient,
  type ClientOptions,
  type Policy,
  type PolicyAction,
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

/** Semantic MCP server exposing every operation of the Policies System API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Policy identifier path parameter. */
const idSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "id must be a plain identifier like pa_test_001")
  .describe("Policy ID");

const policyIdSchema = z.object({ id: idSchema }).strict();

/** Parsed shape of a (possibly nested) policy condition. */
interface ConditionNodeInput {
  conditions?: ConditionNodeInput[];
  key?: string;
  operation?: string;
  values?: string[];
}

const conditionNodeSchema: z.ZodType<ConditionNodeInput> = z.lazy(() =>
  z
    .object({
      conditions: z.array(conditionNodeSchema).optional(),
      key: z.string().optional(),
      operation: z.string().optional(),
      values: z.array(z.string()).optional(),
    })
    .strict()
);

const statementSchema = z
  .object({
    actions: z
      .array(
        z
          .object({
            id: z.string().optional(),
            metadata: z.record(z.unknown()).optional(),
          })
          .strict()
      )
      .optional(),
    condition: conditionNodeSchema.optional(),
    effect: z.string().optional(),
    operation: z.string().optional(),
    resource: z.string().optional(),
  })
  .strict();

const saveRequestSchema = z
  .object({
    name: z.string().min(1).max(200).describe("Policy name"),
    description: z.string().min(1).max(500).describe("Internal policy description"),
    statements: z.array(statementSchema).min(1).describe("Requirements for the policy to apply"),
  })
  .strict();

const savePolicySchema = z
  .object({
    id: idSchema,
    body: saveRequestSchema.describe("Policy payload"),
  })
  .strict();

const evaluateSchema = z
  .object({
    resource: z
      .string()
      .min(1)
      .max(500)
      .describe("Scope on which the policy must be evaluated, e.g. a VRN"),
    context: z
      .record(z.unknown())
      .describe("Conditions the policy needs to satisfy, e.g. { brandId, discountPercentage }"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
export function createMcpTools(client: PoliciesClient): readonly McpTool[] {
  return [
    {
      name: "evaluate_policies",
      description:
        "Consult all policies of the account and return the actions of the ones that satisfy the request context (POST /api/policy-engine/evaluate).",
      method: "POST",
      path: "/api/policy-engine/evaluate",
      operationId: "Policy_Evaluate",
      inputSchema: evaluateSchema,
      handler: (input) =>
        run(evaluateSchema, input, async (parsed): Promise<readonly PolicyAction[]> =>
          client.evaluatePolicies({ resource: parsed.resource, context: parsed.context })
        ),
    },
    {
      name: "list_policies",
      description:
        "Retrieve every policy of the account with its general information (GET /api/policy-engine/policies).",
      method: "GET",
      path: "/api/policy-engine/policies",
      operationId: "Policy_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listPolicies()),
    },
    {
      name: "delete_policy",
      description:
        "Delete a specific policy of the account by its ID (DELETE /api/policy-engine/policies/{id}).",
      method: "DELETE",
      path: "/api/policy-engine/policies/{id}",
      operationId: "Policy_Delete",
      inputSchema: policyIdSchema,
      handler: (input) =>
        run(policyIdSchema, input, async (parsed) => {
          await client.deletePolicy(parsed.id);
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_policy",
      description:
        "Retrieve general information of a policy by its ID (GET /api/policy-engine/policies/{id}).",
      method: "GET",
      path: "/api/policy-engine/policies/{id}",
      operationId: "Policy_Get",
      inputSchema: policyIdSchema,
      handler: (input) =>
        run(policyIdSchema, input, async (parsed): Promise<readonly Policy[]> =>
          client.getPolicy(parsed.id)
        ),
    },
    {
      name: "create_policy",
      description:
        "Create a new policy from scratch for the given ID (POST /api/policy-engine/policies/{id}).",
      method: "POST",
      path: "/api/policy-engine/policies/{id}",
      operationId: "Policy_CreateOrUpdate",
      inputSchema: savePolicySchema,
      handler: (input) =>
        run(savePolicySchema, input, async (parsed): Promise<readonly Policy[]> =>
          client.createPolicy(parsed.id, parsed.body)
        ),
    },
    {
      name: "update_policy",
      description:
        "Update an existing policy of the account (PUT /api/policy-engine/policies/{id}).",
      method: "PUT",
      path: "/api/policy-engine/policies/{id}",
      operationId: "Policy_Update",
      inputSchema: savePolicySchema,
      handler: (input) =>
        run(savePolicySchema, input, async (parsed): Promise<readonly Policy[]> =>
          client.updatePolicy(parsed.id, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PoliciesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PoliciesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PoliciesClient());

export type { ClientOptions };
