import { z } from "zod";
import { ApiError, OrchidClient, type AliasModel, type ClickModelPg, type CreateAliasResponseModel, type GetAliasesModel, type GetClicksModel } from "./client";
import { aliasKeySchema, createAliasSchema, listAliasesSchema, listClicksSchema, statisticsSchema, updateAliasSchema } from "./_schema_patch";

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

/** Semantic MCP server exposing every operation of the Shorten.REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-shorten.rest-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "get_alias",
      description: "Get detailed information for a single alias by alias and domain name (GET /aliases).",
      method: "GET",
      path: "/aliases",
      operationId: "GetAlias",
      inputSchema: aliasKeySchema,
      handler: (input) => run(aliasKeySchema, input, async (parsed): Promise<AliasModel | null> => client.getAlias(parsed)),
    },
    {
      name: "create_alias",
      description: "Create a new short URL alias under a domain, optionally overriding domain level meta tags and snippets (POST /aliases).",
      method: "POST",
      path: "/aliases",
      operationId: "CreateAlias",
      inputSchema: createAliasSchema,
      handler: (input) =>
        run(createAliasSchema, input, async (parsed): Promise<CreateAliasResponseModel> =>
          client.createAlias({ domainName: parsed.domainName, aliasName: parsed.aliasName }, parsed.body)
        ),
    },
    {
      name: "update_alias",
      description: "Update the specified properties of an existing alias; array properties are replaced completely (PUT /aliases).",
      method: "PUT",
      path: "/aliases",
      operationId: "UpdateAlias",
      inputSchema: updateAliasSchema,
      handler: (input) =>
        run(updateAliasSchema, input, async (parsed): Promise<void> =>
          client.updateAlias({ domainName: parsed.domainName, aliasName: parsed.aliasName }, parsed.body)
        ),
    },
    {
      name: "delete_alias",
      description: "Delete a single alias by alias and domain name (DELETE /aliases).",
      method: "DELETE",
      path: "/aliases",
      operationId: "DeleteAlias",
      inputSchema: aliasKeySchema,
      handler: (input) => run(aliasKeySchema, input, async (parsed): Promise<void> => client.deleteAlias(parsed)),
    },
    {
      name: "get_aliases",
      description: "List all alias names for a domain in descending creation order, paged with continueFrom (GET /aliases/all).",
      method: "GET",
      path: "/aliases/all",
      operationId: "GetAliases",
      inputSchema: listAliasesSchema,
      handler: (input) => run(listAliasesSchema, input, async (parsed): Promise<GetAliasesModel> => client.getAliases(parsed)),
    },
    {
      name: "get_clicks",
      description: "Retrieve raw click data for the account in descending creation order, paged with continueFrom (GET /clicks).",
      method: "GET",
      path: "/clicks",
      operationId: "GetClicks",
      inputSchema: listClicksSchema,
      handler: (input) => run(listClicksSchema, input, async (parsed): Promise<GetClicksModel> => client.getClicks(parsed)),
    },
    {
      name: "get_statistics",
      description: "Retrieve raw click statistics filtered by alias, domain or date range (POST /clicks/pg).",
      method: "POST",
      path: "/clicks/pg",
      operationId: "GetStatistics",
      inputSchema: statisticsSchema,
      handler: (input) => run(statisticsSchema, input, async (parsed): Promise<ClickModelPg> => client.getStatistics(parsed)),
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
