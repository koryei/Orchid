import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AllPoliciesCollection,
  type AllPoliciesParams,
  type ClientOptions,
  type PolicyStatusContract,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-9";
const SERVER_VERSION = "2023-05-01-preview";

/** Non-empty, path-safe Azure resource identifier segment. */
const pathSegment = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9._()\-]+$/, `${label} must be a plain Azure resource identifier segment`)
    .describe(label);

const allPoliciesSchema = z
  .object({
    subscriptionId: pathSegment("Azure subscription id (GUID)"),
    resourceGroupName: pathSegment("Resource group name"),
    serviceName: pathSegment("API Management service name"),
    apiVersion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/, "apiVersion must look like 2023-05-01-preview")
      .optional()
      .describe("Overrides the default api-version query parameter"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "all_policies_list_by_service",
      description:
        "Status of all policies of an API Management service, from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies",
      operationId: "AllPolicies_ListByService",
      inputSchema: allPoliciesSchema,
      handler: (input) =>
        run(allPoliciesSchema, input, async (parsed): Promise<AllPoliciesCollection> =>
          client.allPoliciesListByService(parsed as AllPoliciesParams)
        ),
    },
    {
      name: "all_policies_list_all",
      description:
        "Follows the AllPolicies nextLink pagination and returns every policy status entry for a service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies",
      operationId: "AllPolicies_ListByService:paged",
      inputSchema: allPoliciesSchema,
      handler: (input) =>
        run(allPoliciesSchema, input, async (parsed): Promise<PolicyStatusContract[]> =>
          client.allPoliciesListAll(parsed as AllPoliciesParams)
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

export type { ClientOptions };
