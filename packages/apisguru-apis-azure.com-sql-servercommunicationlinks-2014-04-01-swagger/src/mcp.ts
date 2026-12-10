import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommunicationLinkScope,
  type ServerCommunicationLink,
  type ServerCommunicationLinkListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL communication links API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-servercommunicationlinks-2014-04-01-swagger";
const SERVER_VERSION = "2014-04-01";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/communicationLinks";
const ITEM_PATH = `${COLLECTION_PATH}/{communicationLinkName}`;

const serverScopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the SQL server."),
};

const serverScopeSchema = z.object(serverScopeShape).strict();

const linkScopeSchema = z
  .object({
    ...serverScopeShape,
    communicationLinkName: z.string().min(1).describe("The name of the server communication link."),
  })
  .strict();

const linkPropertiesSchema = z
  .object({
    partnerServer: z.string().min(1).describe("The name of the partner server."),
    state: z.string().optional().describe("The state of the link (read-only)."),
  })
  .strict();

const linkSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    kind: z.string().optional().describe("Communication link kind."),
    location: z.string().optional().describe("Communication link location."),
    properties: linkPropertiesSchema.optional().describe("The properties of a server communication link."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serverScopeShape,
    communicationLinkName: z.string().min(1).describe("The name of the server communication link."),
    body: linkSchema.describe("The required parameters for creating a server communication link."),
  })
  .strict();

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

function toBody(link: z.infer<typeof linkSchema>): ServerCommunicationLink {
  const body: ServerCommunicationLink = {
    ...(link.id === undefined ? {} : { id: link.id }),
    ...(link.name === undefined ? {} : { name: link.name }),
    ...(link.type === undefined ? {} : { type: link.type }),
    ...(link.kind === undefined ? {} : { kind: link.kind }),
    ...(link.location === undefined ? {} : { location: link.location }),
    ...(link.properties === undefined ? {} : { properties: link.properties }),
  };
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_server_communication_links",
      description:
        "Gets a list of server communication links for a SQL server (GET /communicationLinks).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ServerCommunicationLinks_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(serverScopeSchema, input, async (parsed): Promise<ServerCommunicationLinkListResult> =>
          client.listByServer(parsed)
        ),
    },
    {
      name: "get_server_communication_link",
      description: "Returns a single server communication link (GET /communicationLinks/{name}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "ServerCommunicationLinks_Get",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(linkScopeSchema, input, async (parsed): Promise<ServerCommunicationLink> =>
          client.getCommunicationLink(parsed)
        ),
    },
    {
      name: "create_or_update_server_communication_link",
      description:
        "Creates a server communication link (PUT /communicationLinks/{name}, long-running operation).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "ServerCommunicationLinks_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ServerCommunicationLink | undefined> => {
          const scope: CommunicationLinkScope = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            communicationLinkName: parsed.communicationLinkName,
          };
          return client.createOrUpdateCommunicationLink(scope, toBody(parsed.body));
        }),
    },
    {
      name: "delete_server_communication_link",
      description: "Deletes a server communication link (DELETE /communicationLinks/{name}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "ServerCommunicationLinks_Delete",
      inputSchema: linkScopeSchema,
      handler: (input) =>
        run(linkScopeSchema, input, async (parsed): Promise<string> => {
          await client.deleteCommunicationLink(parsed);
          return "deleted";
        }),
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
