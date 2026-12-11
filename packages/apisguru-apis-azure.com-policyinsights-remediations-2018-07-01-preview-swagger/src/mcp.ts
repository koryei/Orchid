import { z } from "zod";
import { ApiError, RemediationsClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";
import { MAX_PATH_PARAM_LENGTH, MAX_QUERY_VALUE_LENGTH, isHostilePathValue, redactSecrets } from "./guard";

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

/** Semantic MCP server exposing every operation of the Remediations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_TOP = 1_000;
const MAX_ITEMS = 1_000;
const MAX_STRING = 4_096;

const PATH_PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  managementGroupId: "Management group ID.",
  subscriptionId: "Microsoft Azure subscription ID.",
  resourceGroupName: "Resource group name.",
  resourceId: "Resource ID of the target resource, without a leading slash.",
  remediationName: "The name of the remediation.",
};

/** Hardened schema for one path parameter: bounded length, no traversal, no control characters. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine((value) => !isHostilePathValue(value), { message: `Unsafe path parameter: ${name}` })
    .describe(PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}.`);
}

const topSchema = z
  .number()
  .int()
  .nonnegative()
  .max(MAX_TOP)
  .optional()
  .describe("Maximum number of records to return.");
const filterSchema = z
  .string()
  .max(MAX_QUERY_VALUE_LENGTH)
  .optional()
  .describe("OData filter expression.");

const remediationBodySchema = z
  .object({
    id: z.string().max(MAX_STRING).optional().describe("The ID of the remediation."),
    name: z.string().max(MAX_STRING).optional().describe("The name of the remediation."),
    type: z.string().max(MAX_STRING).optional().describe("The type of the remediation."),
    properties: z
      .object({
        policyAssignmentId: z
          .string()
          .max(MAX_STRING)
          .optional()
          .describe("The resource ID of the policy assignment that should be remediated."),
        policyDefinitionReferenceId: z
          .string()
          .max(MAX_STRING)
          .optional()
          .describe("The policy definition reference ID of the individual definition that should be remediated."),
        filters: z
          .object({
            locations: z
              .array(z.string().max(MAX_STRING))
              .max(MAX_ITEMS)
              .optional()
              .describe("The resource locations that will be remediated."),
          })
          .strict()
          .optional()
          .describe("The filters that determine which resources to remediate."),
      })
      .strict()
      .optional()
      .describe("The remediation properties."),
  })
  .strict();

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.match(/\{([^}]+)\}/g) ?? []) {
    const name = match.slice(1, -1).trim();
    if (name !== "managementGroupsNamespace") {
      names.push(name);
    }
  }
  return names;
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function toolName(operationId: string): string {
  return `remediations_${snakeCase(operationId.replace(/^Remediations_/, ""))}`;
}

/** Build the strict input schema for one endpoint row. */
function schemaFor(entry: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(entry.path)) {
    shape[name] = pathParamSchema(name);
  }
  if (entry.operationId.includes("List")) {
    shape.top = topSchema;
    if (!entry.path.endsWith("listDeployments")) {
      shape.filter = filterSchema;
    }
  }
  if (entry.method === "PUT") {
    shape.body = remediationBodySchema.describe("The remediation parameters.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const serialized: string | undefined = JSON.stringify(data);
  const text = typeof data === "string" ? data : serialized ?? "null";
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, []);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RemediationsClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((entry): McpTool => {
    const schema = schemaFor(entry);
    return {
      name: toolName(entry.operationId),
      description: `Calls ${entry.operationId} (${entry.method} ${entry.path}).`,
      method: entry.method,
      path: entry.path,
      operationId: entry.operationId,
      inputSchema: schema,
      handler: (input) => run(schema, input, (parsed) => client.call(entry.operationId, parsed)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RemediationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RemediationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RemediationsClient());
