import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagementGroupListResult,
  type ManagementGroupWithHierarchy,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Management Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-managementgroups-management-2017-08-31-preview-swagger";
const SERVER_VERSION = "0.0.1";

const MANAGEMENT_GROUPS_PATH = "/providers/Microsoft.Management/managementGroups";
const MANAGEMENT_GROUP_PATH = "/providers/Microsoft.Management/managementGroups/{groupId}";
const OPERATIONS_PATH = "/providers/Microsoft.Management/operations";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-08-31-preview");

const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Page continuation token used when a previous operation returned a partial result; " +
      "the nextLink element includes a token parameter that specifies a starting point for subsequent calls"
  );

const groupIdSchema = z
  .string()
  .min(1)
  .describe(
    "Management Group ID, e.g. 20000000-0001-0000-0000-000000000000. " +
      "The groupId is used as the path segment /providers/Microsoft.Management/managementGroups/{groupId}"
  );

const expandSchema = z
  .enum(["children"])
  .optional()
  .describe("The $expand=children query string parameter requests inclusion of children in the response payload");

const recurseSchema = z
  .boolean()
  .optional()
  .describe("The $recurse=true query string parameter requests inclusion of the entire hierarchy in the response");

const managementGroupsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
    skiptoken: skiptokenSchema,
  })
  .strict();

const managementGroupsGetSchema = z
  .object({
    groupId: groupIdSchema,
    apiVersion: apiVersionSchema,
    expand: expandSchema,
    recurse: recurseSchema,
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
      name: "management_groups_list",
      description:
        "Lists management groups for the authenticated user from GET " +
        `${MANAGEMENT_GROUPS_PATH}, optionally continuing from a page token.`,
      method: "GET",
      path: MANAGEMENT_GROUPS_PATH,
      operationId: "ManagementGroups_List",
      inputSchema: managementGroupsListSchema,
      handler: (input) =>
        run(
          managementGroupsListSchema,
          input,
          async (parsed): Promise<ManagementGroupListResult> =>
            client.managementGroupsList({
              apiVersion: parsed.apiVersion,
              skiptoken: parsed.skiptoken,
            })
        ),
    },
    {
      name: "management_groups_get",
      description:
        "Gets the details of a management group from GET " +
        `${MANAGEMENT_GROUP_PATH}; set expand=children to include direct children and ` +
        "recurse=true to include the entire hierarchy.",
      method: "GET",
      path: MANAGEMENT_GROUP_PATH,
      operationId: "ManagementGroups_Get",
      inputSchema: managementGroupsGetSchema,
      handler: (input) =>
        run(
          managementGroupsGetSchema,
          input,
          async (parsed): Promise<ManagementGroupWithHierarchy> =>
            client.managementGroupsGet({
              groupId: parsed.groupId,
              apiVersion: parsed.apiVersion,
              expand: parsed.expand,
              recurse: parsed.recurse,
            })
        ),
    },
    {
      name: "operations_list",
      description:
        "Lists all of the available management REST API operations from GET " + `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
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
