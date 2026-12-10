import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DatabaseAutomaticTuning,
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

/** Semantic MCP server exposing every operation of the SQL automatic tuning API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-databaseautomatictuning-2015-05-01-preview-swagger";
const SERVER_VERSION = "2015-05-01-preview";
const CURRENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/automaticTuning/current";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("Resource group that contains the database");
const serverName = z.string().min(1).describe("Logical SQL server name");
const databaseName = z.string().min(1).describe("Name of the database");

const pathSchema = z.object({ subscriptionId, resourceGroupName, serverName, databaseName }).strict();

const tuningMode = z.enum(["Inherit", "Custom", "Auto", "Unspecified"]);

const tuningOptions = z
  .object({
    actualState: z.enum(["Off", "On"]).optional(),
    desiredState: z.enum(["Off", "On", "Default"]).optional(),
    reasonCode: z.number().int().optional(),
    reasonDesc: z
      .enum([
        "Default",
        "Disabled",
        "AutoConfigured",
        "InheritedFromServer",
        "QueryStoreOff",
        "QueryStoreReadOnly",
        "NotSupported",
      ])
      .optional(),
  })
  .strict();

const automaticTuning = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        actualState: tuningMode.optional(),
        desiredState: tuningMode.optional(),
        options: z.record(z.string(), tuningOptions).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const updateSchema = z.object({ ...pathSchema.shape, body: automaticTuning }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "database_automatic_tuning_get",
      description:
        "Gets a database's automatic tuning settings, including actual/desired state per advisor, from GET " +
        "on the automaticTuning/current resource.",
      method: "GET",
      path: CURRENT_PATH,
      operationId: "DatabaseAutomaticTuning_Get",
      inputSchema: pathSchema,
      handler: (input) =>
        run(
          pathSchema,
          input,
          async (parsed): Promise<DatabaseAutomaticTuning> =>
            client.getAutomaticTuning({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            })
        ),
    },
    {
      name: "database_automatic_tuning_update",
      description:
        "Updates automatic tuning properties for the target database (overall mode and per-advisor desired " +
        "states) with a PATCH on the automaticTuning/current resource.",
      method: "PATCH",
      path: CURRENT_PATH,
      operationId: "DatabaseAutomaticTuning_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<DatabaseAutomaticTuning> =>
            client.updateAutomaticTuning(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
              },
              parsed.body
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
