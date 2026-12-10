import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ProviderOperationsMetadata,
  type ProviderOperationsMetadataListResult,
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

/** Semantic MCP server exposing every operation of the provider operations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2018-01-01-pre";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .describe("The API version to use for this operation, e.g. 2018-01-01-preview");

const expandField = z
  .string()
  .min(1)
  .optional()
  .describe("Specifies whether to expand the values (defaults to resourceTypes)");

const listSchema = z
  .object({
    apiVersion: apiVersionField,
    expand: expandField,
  })
  .strict();

const getSchema = z
  .object({
    resourceProviderNamespace: z
      .string()
      .min(1)
      .describe("The namespace of the resource provider, e.g. Microsoft.Authorization"),
    apiVersion: apiVersionField,
    expand: expandField,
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
      name: "provider_operations_metadata_list",
      description:
        "Gets provider operations metadata for all resource providers. Calls GET /providers/Microsoft.Authorization/providerOperations.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/providerOperations",
      operationId: "ProviderOperationsMetadata_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<ProviderOperationsMetadataListResult> =>
            client.getProviderOperations({ apiVersion: parsed.apiVersion, expand: parsed.expand })
        ),
    },
    {
      name: "provider_operations_metadata_get",
      description:
        "Gets provider operations metadata for the specified resource provider. Calls GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
      operationId: "ProviderOperationsMetadata_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<ProviderOperationsMetadata> =>
            client.getProviderOperation({
              resourceProviderNamespace: parsed.resourceProviderNamespace,
              apiVersion: parsed.apiVersion,
              expand: parsed.expand,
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
