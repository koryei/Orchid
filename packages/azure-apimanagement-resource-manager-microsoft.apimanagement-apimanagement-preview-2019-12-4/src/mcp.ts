import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IssueCollection,
  type IssueContract,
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

/** Semantic MCP server exposing every operation of the Issues provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-4";
const SERVER_VERSION = "0.0.1";

const ISSUES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";
const ISSUE_PATH = `${ISSUES_PATH}/{issueId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const issueIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Issue identifier. Must be unique in the current API Management service instance");

const filterSchema = z
  .string()
  .optional()
  .describe(
    "OData filter expression over name, apiId, title, description, authorName and state (state supports eq only)"
  );

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-12-01-preview)");

const listByServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getIssueSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    issueId: issueIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

type ListByServiceInput = z.infer<typeof listByServiceSchema>;
type GetIssueInput = z.infer<typeof getIssueSchema>;

function toListParams(parsed: ListByServiceInput) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
  };
}

function toGetParams(parsed: GetIssueInput) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    issueId: parsed.issueId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "issue_list_by_service",
      description:
        "Lists a collection of issues in the specified API Management service instance (GET .../issues).",
      method: "GET",
      path: ISSUES_PATH,
      operationId: "Issue_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<IssueCollection> =>
          client.issueListByService(toListParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "issue_get",
      description: "Gets API Management issue details (GET .../issues/{issueId}).",
      method: "GET",
      path: ISSUE_PATH,
      operationId: "Issue_Get",
      inputSchema: getIssueSchema,
      handler: (input) =>
        run(getIssueSchema, input, async (parsed): Promise<IssueContract> =>
          client.issueGet(toGetParams(parsed), { apiVersion: parsed.apiVersion })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
