import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActionDescription,
  type ActionHelp,
  type ActionHelpResponse,
  type DescribeActionResponse,
  type DescribeServiceResponse,
  type ExecBody,
  type ListActionsResponse,
  type ListServicesResponse,
  type LoginResponse,
  type LogoutResponse,
  type ServiceDescription,
  type ServiceMutationResponse,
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

/** Semantic MCP server exposing every operation of the OSDB REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openlinksw.com-osdb-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const serviceIdSchema = z
  .string()
  .min(1)
  .describe("Unique one word identifier of a service registered with OSDB, e.g. ldp_generic");

const actionIdSchema = z
  .string()
  .min(1)
  .describe("Unique one word identifier of an action supported by the service, e.g. read");

const outputTypeSchema = z
  .enum(["url_only", "generate_rdf", "display_rdf"])
  .optional()
  .describe("OSDB output type: return the action URL, generated RDF, or an RDF viewer URL");

const responseFormatSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Preferred response media type, e.g. application/json, text/turtle, application/rdf+xml");

const execBodySchema = z
  .object({
    "osdb:output_type": outputTypeSchema,
    "osdb:response_format": responseFormatSchema,
    "osdb:body_data_raw": z
      .string()
      .optional()
      .describe("Base64 encoded input data for the action (for example CSV content)"),
    "osdb:body_data_src_url": z
      .string()
      .url()
      .optional()
      .describe("URL of a document holding the action input data"),
    "osdb:body_data_encoding": z
      .string()
      .optional()
      .describe("Media type of the data supplied via osdb:body_data_raw or osdb:body_data_src_url"),
  })
  .passthrough()
  .describe("Action specific parameters plus optional OSDB-specific control properties");

const loadServiceSchema = z
  .object({
    service_description_url: z
      .string()
      .url()
      .describe("URL of the resource containing the service description to load"),
    service_moniker: z
      .string()
      .min(1)
      .optional()
      .describe("Service ID to use for anonymous services or to override the described name"),
  })
  .strict();

const listActionsSchema = z.object({ serviceId: serviceIdSchema }).strict();

const actionRefSchema = z.object({ serviceId: serviceIdSchema, actionId: actionIdSchema }).strict();

const executeActionSchema = z
  .object({ serviceId: serviceIdSchema, actionId: actionIdSchema, body: execBodySchema.optional() })
  .strict();

const emptySchema = z.object({}).strict();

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
      name: "list_actions",
      description:
        "List the action descriptions supported by a registered OSDB service (GET /api/v1/actions/{serviceId}).",
      method: "GET",
      path: "/api/v1/actions/{serviceId}",
      operationId: "listActions",
      inputSchema: listActionsSchema,
      handler: (input) =>
        run(listActionsSchema, input, async (parsed): Promise<ListActionsResponse> =>
          client.listActions(parsed.serviceId)
        ),
    },
    {
      name: "describe_action",
      description:
        "Describe a single action of a service, including its entry point parameters (GET /api/v1/actions/{serviceId}/{actionId}).",
      method: "GET",
      path: "/api/v1/actions/{serviceId}/{actionId}",
      operationId: "describeAction",
      inputSchema: actionRefSchema,
      handler: (input) =>
        run(actionRefSchema, input, async (parsed): Promise<DescribeActionResponse> =>
          client.describeAction(parsed.serviceId, parsed.actionId)
        ),
    },
    {
      name: "execute_action",
      description:
        "Execute a registered service action with action specific parameters supplied as a JSON object (POST /api/v1/actions/{serviceId}/{actionId}/exec).",
      method: "POST",
      path: "/api/v1/actions/{serviceId}/{actionId}/exec",
      operationId: "executeAction",
      inputSchema: executeActionSchema,
      handler: (input) =>
        run(executeActionSchema, input, async (parsed): Promise<unknown> =>
          client.executeAction(parsed.serviceId, parsed.actionId, (parsed.body ?? {}) as ExecBody)
        ),
    },
    {
      name: "action_help",
      description:
        "Return the help text of a service action, listing its command line options (GET /api/v1/actions/{serviceId}/{actionId}/help).",
      method: "GET",
      path: "/api/v1/actions/{serviceId}/{actionId}/help",
      operationId: "actionHelp",
      inputSchema: actionRefSchema,
      handler: (input) =>
        run(actionRefSchema, input, async (parsed): Promise<ActionHelpResponse> =>
          client.actionHelp(parsed.serviceId, parsed.actionId)
        ),
    },
    {
      name: "login",
      description:
        "Log the current WebID into the OSDB server and return the authenticated user (GET /api/v1/login).",
      method: "GET",
      path: "/api/v1/login",
      operationId: "login",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<LoginResponse> => client.login()),
    },
    {
      name: "logout",
      description: "End the current OSDB session (GET /api/v1/logout).",
      method: "GET",
      path: "/api/v1/logout",
      operationId: "logout",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<LogoutResponse> => client.logout()),
    },
    {
      name: "list_services",
      description: "List every service registered with the OSDB server (GET /api/v1/services).",
      method: "GET",
      path: "/api/v1/services",
      operationId: "listServices",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ListServicesResponse> => client.listServices()),
    },
    {
      name: "load_service",
      description:
        "Load a service description into the OSDB service registry (POST /api/v1/services).",
      method: "POST",
      path: "/api/v1/services",
      operationId: "loadService",
      inputSchema: loadServiceSchema,
      handler: (input) =>
        run(loadServiceSchema, input, async (parsed): Promise<ServiceMutationResponse> =>
          client.loadService({
            service_description_url: parsed.service_description_url,
            service_moniker: parsed.service_moniker,
          })
        ),
    },
    {
      name: "describe_service",
      description: "Describe one service registered with OSDB (GET /api/v1/services/{serviceId}).",
      method: "GET",
      path: "/api/v1/services/{serviceId}",
      operationId: "describeService",
      inputSchema: listActionsSchema,
      handler: (input) =>
        run(listActionsSchema, input, async (parsed): Promise<DescribeServiceResponse> =>
          client.describeService(parsed.serviceId)
        ),
    },
    {
      name: "unload_service",
      description:
        "Remove a service description from the OSDB service registry (DELETE /api/v1/services/{serviceId}).",
      method: "DELETE",
      path: "/api/v1/services/{serviceId}",
      operationId: "unloadService",
      inputSchema: listActionsSchema,
      handler: (input) =>
        run(listActionsSchema, input, async (parsed): Promise<ServiceMutationResponse> =>
          client.unloadService(parsed.serviceId)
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

export type { ActionDescription, ActionHelp, ServiceDescription };
