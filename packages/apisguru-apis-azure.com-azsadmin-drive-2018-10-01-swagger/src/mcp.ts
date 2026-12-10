import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Drive, type DriveList } from "./client";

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

/** Semantic MCP server exposing every operation of the storage drives API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-drive-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const DRIVES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/drives";
const DRIVE_PATH = `${DRIVES_PATH}/{drive}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API Version query parameter, defaults to 2018-10-01");

const pathSchema = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).describe("Name of the resource group."),
  location: z.string().min(1).describe("Location of the resource."),
  scaleUnit: z.string().min(1).describe("Name of the scale units."),
  storageSubSystem: z.string().min(1).describe("Name of the storage system."),
};

const drivesListSchema = z
  .object({
    ...pathSchema,
    apiVersion: apiVersionSchema,
    filter: z.string().optional().describe("OData filter applied as the $filter query parameter"),
  })
  .strict();

const drivesGetSchema = z
  .object({
    ...pathSchema,
    drive: z.string().min(1).describe("Name of the storage drive."),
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
      name: "drives_list",
      description: `Returns a list of all storage drives at a location from GET ${DRIVES_PATH}.`,
      method: "GET",
      path: DRIVES_PATH,
      operationId: "Drives_List",
      inputSchema: drivesListSchema,
      handler: (input) =>
        run(drivesListSchema, input, async (parsed): Promise<DriveList> =>
          client.drivesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            scaleUnit: parsed.scaleUnit,
            storageSubSystem: parsed.storageSubSystem,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "drives_get",
      description: `Returns the requested storage drive from GET ${DRIVE_PATH}.`,
      method: "GET",
      path: DRIVE_PATH,
      operationId: "Drives_Get",
      inputSchema: drivesGetSchema,
      handler: (input) =>
        run(drivesGetSchema, input, async (parsed): Promise<Drive> =>
          client.drivesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            scaleUnit: parsed.scaleUnit,
            storageSubSystem: parsed.storageSubSystem,
            drive: parsed.drive,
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
