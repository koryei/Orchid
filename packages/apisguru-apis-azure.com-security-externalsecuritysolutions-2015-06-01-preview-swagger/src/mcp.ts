import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ExternalSecuritySolution,
  type ExternalSecuritySolutionList,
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

/** Semantic MCP server exposing every operation of the external security solutions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-externalsecuritysolutions-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATTERN = /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/;
const RESOURCE_GROUP_PATTERN = /^[-\w._()]+$/;

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation, defaults to 2015-06-01-preview");

const subscriptionIdField = z
  .string()
  .regex(SUBSCRIPTION_PATTERN, "subscriptionId must be an Azure subscription GUID")
  .describe("Azure subscription ID");

const ascLocationField = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription (e.g. centralus)");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const listByHomeRegionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    ascLocation: ascLocationField,
    apiVersion: apiVersionField,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .regex(RESOURCE_GROUP_PATTERN, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
      .describe("The name of the resource group within the user's subscription"),
    ascLocation: ascLocationField,
    externalSecuritySolutionsName: z
      .string()
      .min(1)
      .describe("Name of an external security solution"),
    apiVersion: apiVersionField,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "external_security_solutions_list",
      description:
        "Gets a list of external security solutions for the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions",
      operationId: "ExternalSecuritySolutions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ExternalSecuritySolutionList> =>
          client.listExternalSecuritySolutions({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "external_security_solutions_list_by_home_region",
      description:
        "Gets a list of external security solutions for the subscription and location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions",
      operationId: "ExternalSecuritySolutions_ListByHomeRegion",
      inputSchema: listByHomeRegionSchema,
      handler: (input) =>
        run(listByHomeRegionSchema, input, async (parsed): Promise<ExternalSecuritySolutionList> =>
          client.listExternalSecuritySolutionsByHomeRegion({
            subscriptionId: parsed.subscriptionId,
            ascLocation: parsed.ascLocation,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "external_security_solutions_get",
      description:
        "Gets a specific external security solution from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}",
      operationId: "ExternalSecuritySolutions_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ExternalSecuritySolution> =>
          client.getExternalSecuritySolution({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ascLocation: parsed.ascLocation,
            externalSecuritySolutionsName: parsed.externalSecuritySolutionsName,
            apiVersion: parsed.apiVersion,
          })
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
