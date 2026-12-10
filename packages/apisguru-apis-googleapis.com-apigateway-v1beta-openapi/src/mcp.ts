import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Api,
  type ApiConfig,
  type ClientOptions,
  type Gateway,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the API Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-apigateway-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const nameSchema = z.string().min(1).describe("Fully qualified resource name, e.g. projects/p/locations/global");
const parentSchema = z
  .string()
  .min(1)
  .describe("Parent resource, e.g. projects/p/locations/global for APIs or projects/p/locations/global/apis/a");
const resourceSchema = z
  .string()
  .min(1)
  .describe("IAM resource name, e.g. projects/p/locations/global/gateways/g");
const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("Arbitrary JSON request body");
const pageFilterSchema = z.string().optional().describe("Filter expression narrowing the results");
const pageSizeSchema = z.number().int().min(0).optional().describe("Maximum number of results per page");
const pageTokenSchema = z.string().optional().describe("Page token from a previous response");

const labelsSchema = z.record(z.string(), z.string()).optional().describe("Resource labels");

const apiBodySchema: z.ZodType<Api> = z
  .object({
    name: z.string().optional().describe("Output only. Resource name of the API"),
    displayName: z.string().optional().describe("Display name"),
    managedService: z.string().optional().describe("Immutable Google Managed Service name"),
    state: z.string().optional().describe("Output only. State of the API"),
    labels: labelsSchema,
    createTime: z.string().optional().describe("Output only. Created time"),
    updateTime: z.string().optional().describe("Output only. Updated time"),
  })
  .strict();

const apiConfigBodySchema: z.ZodType<ApiConfig> = z
  .object({
    name: z.string().optional().describe("Output only. Resource name of the API Config"),
    displayName: z.string().optional().describe("Display name"),
    gatewayServiceAccount: z.string().optional().describe("Service account used by gateways serving this config"),
    serviceConfigId: z.string().optional().describe("Output only. Associated Service Config ID"),
    state: z.string().optional().describe("Output only. State of the API Config"),
    labels: labelsSchema,
    createTime: z.string().optional().describe("Output only. Created time"),
    updateTime: z.string().optional().describe("Output only. Updated time"),
  })
  .strict();

const gatewayBodySchema: z.ZodType<Gateway> = z
  .object({
    name: z.string().optional().describe("Output only. Resource name of the Gateway"),
    apiConfig: z.string().optional().describe("Resource name of the API Config for this Gateway"),
    displayName: z.string().optional().describe("Display name"),
    defaultHostname: z.string().optional().describe("Output only. Default API Gateway host name"),
    state: z.string().optional().describe("Output only. Current state of the Gateway"),
    labels: labelsSchema,
    createTime: z.string().optional().describe("Output only. Created time"),
    updateTime: z.string().optional().describe("Output only. Updated time"),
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
  const deleteOperationSchema = z.object({ name: nameSchema }).strict();
  const getOperationSchema = z
    .object({
      name: nameSchema,
      view: z.enum(["CONFIG_VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional().describe("Response field view"),
    })
    .strict();
  const patchGatewaySchema = z
    .object({
      name: nameSchema.describe("Gateway resource name, e.g. projects/p/locations/l/gateways/g"),
      updateMask: z.string().optional().describe("Field mask of the Gateway fields to overwrite"),
      gateway: gatewayBodySchema.optional().describe("Gateway fields to apply"),
    })
    .strict();
  const listLocationsSchema = z
    .object({
      name: nameSchema,
      filter: pageFilterSchema,
      pageSize: pageSizeSchema,
      pageToken: pageTokenSchema,
    })
    .strict();
  const listOperationsSchema = z
    .object({
      name: nameSchema,
      filter: pageFilterSchema,
      pageSize: pageSizeSchema,
      pageToken: pageTokenSchema,
    })
    .strict();
  const cancelOperationSchema = z
    .object({ name: nameSchema, body: jsonObjectSchema.optional() })
    .strict();
  const listApisSchema = z
    .object({
      parent: parentSchema,
      filter: pageFilterSchema,
      orderBy: z.string().optional().describe("Ordering of the results"),
      pageSize: pageSizeSchema,
      pageToken: pageTokenSchema,
    })
    .strict();
  const createApiSchema = z
    .object({ parent: parentSchema, apiId: z.string().optional().describe("Identifier to assign to the API"), api: apiBodySchema.optional() })
    .strict();
  const listApiConfigsSchema = z
    .object({
      parent: parentSchema,
      filter: pageFilterSchema,
      orderBy: z.string().optional().describe("Ordering of the results"),
      pageSize: pageSizeSchema,
      pageToken: pageTokenSchema,
    })
    .strict();
  const createApiConfigSchema = z
    .object({
      parent: parentSchema,
      apiConfigId: z.string().optional().describe("Identifier to assign to the API Config"),
      apiConfig: apiConfigBodySchema.optional(),
    })
    .strict();
  const listGatewaysSchema = z
    .object({
      parent: parentSchema,
      filter: pageFilterSchema,
      orderBy: z.string().optional().describe("Ordering of the results"),
      pageSize: pageSizeSchema,
      pageToken: pageTokenSchema,
    })
    .strict();
  const createGatewaySchema = z
    .object({
      parent: parentSchema,
      gatewayId: z.string().optional().describe("Identifier to assign to the Gateway"),
      gateway: gatewayBodySchema.optional(),
    })
    .strict();
  const getIamPolicySchema = z
    .object({
      resource: resourceSchema,
      requestedPolicyVersion: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Maximum policy version used to format the policy"),
    })
    .strict();
  const setIamPolicySchema = z.object({ resource: resourceSchema, body: jsonObjectSchema.optional() }).strict();
  const testIamPermissionsSchema = z
    .object({ resource: resourceSchema, body: jsonObjectSchema.optional() })
    .strict();

  return [
    {
      name: "delete_operation",
      description: "Deletes a long-running operation from DELETE /v1beta/{name}.",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "apigateway.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) => run(deleteOperationSchema, input, (p) => client.deleteOperation(p.name)),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation from GET /v1beta/{name}.",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "apigateway.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) => run(getOperationSchema, input, (p) => client.getOperation(p.name, { view: p.view })),
    },
    {
      name: "patch_gateway",
      description: "Updates the parameters of a single Gateway from PATCH /v1beta/{name}.",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "apigateway.projects.locations.gateways.patch",
      inputSchema: patchGatewaySchema,
      handler: (input) =>
        run(patchGatewaySchema, input, (p) =>
          client.patchGateway(p.name, p.gateway, { updateMask: p.updateMask })
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations from GET /v1beta/{name}/locations.",
      method: "GET",
      path: "/v1beta/{name}/locations",
      operationId: "apigateway.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, (p) =>
          client.listLocations(p.name, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match a filter from GET /v1beta/{name}/operations.",
      method: "GET",
      path: "/v1beta/{name}/operations",
      operationId: "apigateway.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, (p) =>
          client.listOperations(p.name, { filter: p.filter, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation from POST /v1beta/{name}:cancel.",
      method: "POST",
      path: "/v1beta/{name}:cancel",
      operationId: "apigateway.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) => run(cancelOperationSchema, input, (p) => client.cancelOperation(p.name, p.body)),
    },
    {
      name: "list_apis",
      description: "Lists Apis in a given project and location from GET /v1beta/{parent}/apis.",
      method: "GET",
      path: "/v1beta/{parent}/apis",
      operationId: "apigateway.projects.locations.apis.list",
      inputSchema: listApisSchema,
      handler: (input) =>
        run(listApisSchema, input, (p) =>
          client.listApis(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "create_api",
      description: "Creates a new Api in a given project and location from POST /v1beta/{parent}/apis.",
      method: "POST",
      path: "/v1beta/{parent}/apis",
      operationId: "apigateway.projects.locations.apis.create",
      inputSchema: createApiSchema,
      handler: (input) =>
        run(createApiSchema, input, (p) => client.createApi(p.parent, p.api, { apiId: p.apiId })),
    },
    {
      name: "list_api_configs",
      description: "Lists ApiConfigs in a given project and location from GET /v1beta/{parent}/configs.",
      method: "GET",
      path: "/v1beta/{parent}/configs",
      operationId: "apigateway.projects.locations.apis.configs.list",
      inputSchema: listApiConfigsSchema,
      handler: (input) =>
        run(listApiConfigsSchema, input, (p) =>
          client.listApiConfigs(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "create_api_config",
      description: "Creates a new ApiConfig in a given project and location from POST /v1beta/{parent}/configs.",
      method: "POST",
      path: "/v1beta/{parent}/configs",
      operationId: "apigateway.projects.locations.apis.configs.create",
      inputSchema: createApiConfigSchema,
      handler: (input) =>
        run(createApiConfigSchema, input, (p) =>
          client.createApiConfig(p.parent, p.apiConfig, { apiConfigId: p.apiConfigId })
        ),
    },
    {
      name: "list_gateways",
      description: "Lists Gateways in a given project and location from GET /v1beta/{parent}/gateways.",
      method: "GET",
      path: "/v1beta/{parent}/gateways",
      operationId: "apigateway.projects.locations.gateways.list",
      inputSchema: listGatewaysSchema,
      handler: (input) =>
        run(listGatewaysSchema, input, (p) =>
          client.listGateways(p.parent, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "create_gateway",
      description: "Creates a new Gateway in a given project and location from POST /v1beta/{parent}/gateways.",
      method: "POST",
      path: "/v1beta/{parent}/gateways",
      operationId: "apigateway.projects.locations.gateways.create",
      inputSchema: createGatewaySchema,
      handler: (input) =>
        run(createGatewaySchema, input, (p) =>
          client.createGateway(p.parent, p.gateway, { gatewayId: p.gatewayId })
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource from GET /v1beta/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1beta/{resource}:getIamPolicy",
      operationId: "apigateway.projects.locations.gateways.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, (p) =>
          client.getIamPolicy(p.resource, { requestedPolicyVersion: p.requestedPolicyVersion })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on a resource from POST /v1beta/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta/{resource}:setIamPolicy",
      operationId: "apigateway.projects.locations.gateways.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) => run(setIamPolicySchema, input, (p) => client.setIamPolicy(p.resource, p.body)),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions the caller has on a resource from POST /v1beta/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta/{resource}:testIamPermissions",
      operationId: "apigateway.projects.locations.gateways.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, (p) => client.testIamPermissions(p.resource, p.body)),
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

export type { ClientOptions, JsonObject };
