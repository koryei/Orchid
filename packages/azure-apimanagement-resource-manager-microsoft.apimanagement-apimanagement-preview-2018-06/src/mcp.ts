import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IssueContract,
  type IssueList,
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

/** Semantic MCP server exposing every operation of the Issues API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06";
const SERVER_VERSION = "0.0.1";

const ISSUES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";
const ISSUE_TEMPLATE = `${ISSUES_TEMPLATE}/{issueId}`;

const listIssuesSchema = z
  .object({
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group, e.g. rg1"),
    serviceName: z
      .string()
      .min(1)
      .max(50)
      .describe("The name of the API Management service, e.g. apimService1"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. state eq 'open'"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Version of the API to be used with the client request"),
  })
  .strict();

const getIssueSchema = z
  .object({
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group, e.g. rg1"),
    serviceName: z
      .string()
      .min(1)
      .max(50)
      .describe("The name of the API Management service, e.g. apimService1"),
    issueId: z
      .string()
      .min(1)
      .max(256)
      .describe("Issue identifier, e.g. 57d2ef278aa04f0ad01d6cdc"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Version of the API to be used with the client request"),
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
      name: "issue_list_by_service",
      description:
        "Lists a collection of issues in the specified Azure API Management service instance (GET .../issues).",
      method: "GET",
      path: ISSUES_TEMPLATE,
      operationId: "Issue_ListByService",
      inputSchema: listIssuesSchema,
      handler: (input) =>
        run(
          listIssuesSchema,
          input,
          async (parsed): Promise<IssueList> =>
            client.issueListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "issue_get",
      description:
        "Gets the details of a single Azure API Management issue (GET .../issues/{issueId}).",
      method: "GET",
      path: ISSUE_TEMPLATE,
      operationId: "Issue_Get",
      inputSchema: getIssueSchema,
      handler: (input) =>
        run(
          getIssueSchema,
          input,
          async (parsed): Promise<IssueContract> =>
            client.issueGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              issueId: parsed.issueId,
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
