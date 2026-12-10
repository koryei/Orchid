import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdministratorListResult,
  type ClientOptions,
  type ServerAzureADAdministrator,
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

/** Semantic MCP server exposing every operation of the administrators API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-serverazureadadministrators-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ADMINISTRATORS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/administrators";
const ADMINISTRATOR_PATH = `${ADMINISTRATORS_BASE}/{administratorName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource.");

const serverNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9][a-z0-9-]*$/)
  .describe("The name of the SQL server.");

const administratorNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/)
  .describe("The name of the server active directory administrator, e.g. ActiveDirectory.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01-preview).");

const administratorPropertiesSchema = z
  .object({
    administratorType: z.literal("ActiveDirectory").describe("Type of the server administrator."),
    login: z.string().min(1).describe("Login name of the server administrator."),
    sid: z.string().uuid().describe("SID (object ID) of the server administrator."),
    tenantId: z.string().uuid().optional().describe("Tenant ID of the administrator."),
  })
  .strict();

const administratorBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: administratorPropertiesSchema.optional(),
  })
  .strict();

const serverSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const administratorSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    administratorName: administratorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const administratorWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    administratorName: administratorNameSchema,
    body: administratorBodySchema,
    apiVersion: apiVersionSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "administrators_list_by_server",
      description:
        "Gets a list of server Active Directory administrators via GET .../servers/{serverName}/administrators.",
      method: "GET",
      path: ADMINISTRATORS_BASE,
      operationId: "ServerAzureADAdministrators_ListByServer",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<AdministratorListResult> =>
          client.administratorsListByServer(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "administrators_delete",
      description: "Deletes an existing server Active Directory administrator (long running operation).",
      method: "DELETE",
      path: ADMINISTRATOR_PATH,
      operationId: "ServerAzureADAdministrators_Delete",
      inputSchema: administratorSchema,
      handler: (input) =>
        run(administratorSchema, input, async (parsed): Promise<void> =>
          client.administratorsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              administratorName: parsed.administratorName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "administrators_get",
      description: "Gets a server Active Directory administrator by name.",
      method: "GET",
      path: ADMINISTRATOR_PATH,
      operationId: "ServerAzureADAdministrators_Get",
      inputSchema: administratorSchema,
      handler: (input) =>
        run(administratorSchema, input, async (parsed): Promise<ServerAzureADAdministrator> =>
          client.administratorsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              administratorName: parsed.administratorName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "administrators_create_or_update",
      description:
        "Creates a new server Active Directory administrator or updates an existing one (long running operation).",
      method: "PUT",
      path: ADMINISTRATOR_PATH,
      operationId: "ServerAzureADAdministrators_CreateOrUpdate",
      inputSchema: administratorWithBodySchema,
      handler: (input) =>
        run(administratorWithBodySchema, input, async (parsed): Promise<ServerAzureADAdministrator> =>
          client.administratorsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              administratorName: parsed.administratorName,
            },
            {
              id: parsed.body.id,
              name: parsed.body.name,
              type: parsed.body.type,
              properties: parsed.body.properties,
            },
            { apiVersion: parsed.apiVersion }
          )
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
