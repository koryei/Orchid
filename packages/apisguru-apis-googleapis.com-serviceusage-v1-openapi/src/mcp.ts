import { z } from "zod";
import {
  ApiError,
  ServiceUsageClient,
  type BatchGetServicesResponse,
  type ClientOptions,
  type Empty,
  type GoogleRequestParams,
  type ListOperationsResponse,
  type ListServicesResponse,
  type Operation,
  type Service,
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

/** Semantic MCP server exposing every operation of the Service Usage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-serviceusage-v1-openapi";
const SERVER_VERSION = "v1";

/** Standard Google API query parameters, nested under `params` on every tool. */
const googleParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().min(1).optional().describe("JSONP callback"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Indent the response"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket (max 40 characters)"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

type GoogleParams = z.infer<typeof googleParamsSchema>;

function googleParamsOrEmpty(params: GoogleParams | undefined): GoogleRequestParams {
  return params ?? {};
}

const paramsField = googleParamsSchema.optional().describe("Standard Google API query parameters");

const namePath = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/123/services/serviceusage.googleapis.com or operations/abc");

const parentPath = z.string().min(1).describe("Parent resource, e.g. projects/123");

const listOperationsSchema = z
  .object({
    filter: z.string().min(1).optional().describe("The standard list filter"),
    name: z.string().min(1).optional().describe("The name of the operation's parent resource"),
    pageSize: z.number().int().min(0).optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    params: paramsField,
  })
  .strict();

const deleteOperationSchema = z
  .object({
    name: namePath.describe("The name of the operation resource to be deleted"),
    params: paramsField,
  })
  .strict();

const getServiceSchema = z
  .object({
    name: namePath.describe("Name of the consumer and service to get the ConsumerState for"),
    params: paramsField,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: namePath.describe("The name of the operation resource to be cancelled"),
    params: paramsField,
  })
  .strict();

const disableServiceSchema = z
  .object({
    name: namePath.describe("Name of the consumer and service to disable the service on"),
    checkIfServiceHasUsage: z
      .enum(["CHECK_IF_SERVICE_HAS_USAGE_UNSPECIFIED", "SKIP", "CHECK"])
      .optional()
      .describe("Defines the behavior for checking service usage when disabling a service"),
    disableDependentServices: z
      .boolean()
      .optional()
      .describe("Also disable services that depend on this service"),
    params: paramsField,
  })
  .strict();

const enableServiceSchema = z
  .object({
    name: namePath.describe("Name of the consumer and service to enable the service on"),
    params: paramsField,
  })
  .strict();

const listServicesSchema = z
  .object({
    parent: parentPath,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Only list services that conform to the given filter (state:ENABLED or state:DISABLED)"),
    pageSize: z.number().int().min(0).max(200).optional().describe("Requested page size, at most 200"),
    pageToken: z.string().min(1).optional().describe("Token identifying which result to start with"),
    params: paramsField,
  })
  .strict();

const batchEnableServicesSchema = z
  .object({
    parent: parentPath.describe("Parent to enable services on"),
    serviceIds: z
      .array(z.string().min(1))
      .max(20)
      .optional()
      .describe("Identifiers of the services to enable, e.g. ['serviceusage.googleapis.com']"),
    params: paramsField,
  })
  .strict();

const batchGetServicesSchema = z
  .object({
    parent: parentPath.describe("Parent to retrieve services from"),
    names: z
      .array(z.string().min(1))
      .max(30)
      .optional()
      .describe("Names of the services to retrieve, at most 30 per request"),
    params: paramsField,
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
export function createMcpTools(client: ServiceUsageClient): readonly McpTool[] {
  return [
    {
      name: "list_operations",
      description:
        "List long-running operations that match a filter, with pagination (GET /v1/operations).",
      method: "GET",
      path: "/v1/operations",
      operationId: "serviceusage.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(
            {
              filter: parsed.filter,
              name: parsed.name,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "delete_operation",
      description:
        "Delete a long-running operation once the client is no longer interested in its result; does not cancel it (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "serviceusage.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed): Promise<Empty> =>
          client.deleteOperation(parsed.name, googleParamsOrEmpty(parsed.params))
        ),
    },
    {
      name: "get_service",
      description:
        "Return the service configuration and enabled state for a given service (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "serviceusage.services.get",
      inputSchema: getServiceSchema,
      handler: (input) =>
        run(getServiceSchema, input, async (parsed): Promise<Service> =>
          client.getService(parsed.name, googleParamsOrEmpty(parsed.params))
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation; the operation is kept with a CANCELLED error (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "serviceusage.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation(parsed.name, {}, googleParamsOrEmpty(parsed.params))
        ),
    },
    {
      name: "disable_service",
      description:
        "Disable a service so it can no longer be used with a project, optionally disabling dependent services (POST /v1/{name}:disable).",
      method: "POST",
      path: "/v1/{name}:disable",
      operationId: "serviceusage.services.disable",
      inputSchema: disableServiceSchema,
      handler: (input) =>
        run(disableServiceSchema, input, async (parsed): Promise<Operation> =>
          client.disableService(
            parsed.name,
            {
              checkIfServiceHasUsage: parsed.checkIfServiceHasUsage,
              disableDependentServices: parsed.disableDependentServices,
            },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "enable_service",
      description: "Enable a service so it can be used with a project (POST /v1/{name}:enable).",
      method: "POST",
      path: "/v1/{name}:enable",
      operationId: "serviceusage.services.enable",
      inputSchema: enableServiceSchema,
      handler: (input) =>
        run(enableServiceSchema, input, async (parsed): Promise<Operation> =>
          client.enableService(parsed.name, {}, googleParamsOrEmpty(parsed.params))
        ),
    },
    {
      name: "list_services",
      description:
        "List all services available to a project together with their current state, filterable by state (GET /v1/{parent}/services).",
      method: "GET",
      path: "/v1/{parent}/services",
      operationId: "serviceusage.services.list",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(listServicesSchema, input, async (parsed): Promise<ListServicesResponse> =>
          client.listServices(
            parsed.parent,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "batch_enable_services",
      description:
        "Atomically enable multiple services on a project; if any service fails, no state changes occur (POST /v1/{parent}/services:batchEnable).",
      method: "POST",
      path: "/v1/{parent}/services:batchEnable",
      operationId: "serviceusage.services.batchEnable",
      inputSchema: batchEnableServicesSchema,
      handler: (input) =>
        run(batchEnableServicesSchema, input, async (parsed): Promise<Operation> =>
          client.batchEnableServices(
            parsed.parent,
            { serviceIds: parsed.serviceIds },
            googleParamsOrEmpty(parsed.params)
          )
        ),
    },
    {
      name: "batch_get_services",
      description:
        "Return the service configurations and enabled states for a list of services (GET /v1/{parent}/services:batchGet).",
      method: "GET",
      path: "/v1/{parent}/services:batchGet",
      operationId: "serviceusage.services.batchGet",
      inputSchema: batchGetServicesSchema,
      handler: (input) =>
        run(batchGetServicesSchema, input, async (parsed): Promise<BatchGetServicesResponse> =>
          client.batchGetServices(parsed.parent, parsed.names, googleParamsOrEmpty(parsed.params))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceUsageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceUsageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceUsageClient());

export type { ClientOptions };
