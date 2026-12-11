import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeletedServiceContract,
  type DeletedServicesCollection,
  type PurgeResult,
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

/** Semantic MCP server exposing every operation of the Azure ApiManagementClient. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-4";
const SERVER_VERSION = "2023-03-01-preview";

const PATH_LIST = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices";
const PATH_BY_NAME =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/, "subscriptionId must not contain path separators")
  .describe("Azure subscription identifier");

const locationSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/, "location must not contain path separators")
  .describe("Azure region of the soft-deleted API Management service, e.g. westeurope");

const serviceNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/, "serviceName must not contain path separators")
  .describe("Name of the soft-deleted API Management service instance");

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const byNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    serviceName: serviceNameSchema,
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
      name: "deleted_services_list_by_subscription",
      description:
        "Lists all soft-deleted API Management services available for undelete for the given subscription (GET " +
        PATH_LIST +
        ").",
      method: "GET",
      path: PATH_LIST,
      operationId: "DeletedServices_ListBySubscription",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeletedServicesCollection> =>
          client.listDeletedServices({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "deleted_services_get_by_name",
      description:
        "Gets one soft-deleted API Management service by location and name (GET " + PATH_BY_NAME + ").",
      method: "GET",
      path: PATH_BY_NAME,
      operationId: "DeletedServices_GetByName",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<DeletedServiceContract> =>
          client.getDeletedServiceByName({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            serviceName: parsed.serviceName,
          })
        ),
    },
    {
      name: "deleted_services_purge",
      description:
        "Purges a soft-deleted API Management service with no option to undelete; returns 200/202/204 status, " +
        "the long-running location header and the service contract (DELETE " +
        PATH_BY_NAME +
        ").",
      method: "DELETE",
      path: PATH_BY_NAME,
      operationId: "DeletedServices_Purge",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<PurgeResult> =>
          client.purgeDeletedService({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            serviceName: parsed.serviceName,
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
