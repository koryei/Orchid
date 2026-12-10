import { z } from "zod";
import {
  ApiError,
  DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH,
  DISCOVERED_SECURITY_SOLUTIONS_PATH,
  DISCOVERED_SECURITY_SOLUTION_PATH,
  OrchidClient,
  type ClientOptions,
  type DiscoveredSecuritySolution,
  type DiscoveredSecuritySolutionList,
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

/** Semantic MCP server exposing every operation of the Security Center provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-discoveredsecuritysolutions-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation, defaults to 2015-06-01-preview");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Azure subscription ID, a UUID such as 20ff7fc3-e762-44dd-bd96-b71116dcdc23");

const ascLocationField = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription, for example centralus");

const discoveredSecuritySolutionsListSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const discoveredSecuritySolutionsListByHomeRegionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    ascLocation: ascLocationField,
    apiVersion: apiVersionField,
  })
  .strict();

const discoveredSecuritySolutionsGetSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group within the user's subscription, case insensitive"),
    ascLocation: ascLocationField,
    discoveredSecuritySolutionName: z.string().min(1).describe("Name of a discovered security solution"),
    apiVersion: apiVersionField,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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
    return errorResult(parsed.error);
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
      name: "discovered_security_solutions_list",
      description:
        "Gets a list of discovered Security Solutions for the subscription " +
        `from GET ${DISCOVERED_SECURITY_SOLUTIONS_PATH}.`,
      method: "GET",
      path: DISCOVERED_SECURITY_SOLUTIONS_PATH,
      operationId: "DiscoveredSecuritySolutions_List",
      inputSchema: discoveredSecuritySolutionsListSchema,
      handler: (input) =>
        run(discoveredSecuritySolutionsListSchema, input, (parsed): Promise<DiscoveredSecuritySolutionList> =>
          client.discoveredSecuritySolutionsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "discovered_security_solutions_list_by_home_region",
      description:
        "Gets a list of discovered Security Solutions for the subscription and location " +
        `from GET ${DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH}.`,
      method: "GET",
      path: DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH,
      operationId: "DiscoveredSecuritySolutions_ListByHomeRegion",
      inputSchema: discoveredSecuritySolutionsListByHomeRegionSchema,
      handler: (input) =>
        run(
          discoveredSecuritySolutionsListByHomeRegionSchema,
          input,
          (parsed): Promise<DiscoveredSecuritySolutionList> =>
            client.discoveredSecuritySolutionsListByHomeRegion({
              subscriptionId: parsed.subscriptionId,
              ascLocation: parsed.ascLocation,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "discovered_security_solutions_get",
      description:
        "Gets a specific discovered Security Solution " + `from GET ${DISCOVERED_SECURITY_SOLUTION_PATH}.`,
      method: "GET",
      path: DISCOVERED_SECURITY_SOLUTION_PATH,
      operationId: "DiscoveredSecuritySolutions_Get",
      inputSchema: discoveredSecuritySolutionsGetSchema,
      handler: (input) =>
        run(discoveredSecuritySolutionsGetSchema, input, (parsed): Promise<DiscoveredSecuritySolution> =>
          client.discoveredSecuritySolutionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ascLocation: parsed.ascLocation,
            discoveredSecuritySolutionName: parsed.discoveredSecuritySolutionName,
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
