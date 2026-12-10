import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-apigateway-v1-openapi";
const SERVER_VERSION = "1.0.0";

const systemShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identity, at most 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media (raw, multipart)."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media (media, multipart)."),
};

const jsonBody = z.record(z.unknown()).describe("JSON request body.");

const operationName = z
  .string()
  .min(1)
  .describe("Operation resource name, e.g. projects/p/locations/global/operations/op-1.");

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/p/locations/global/gateways/gw-1.");

const parentName = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. projects/p/locations/global.");

const pagingShape = {
  filter: z.string().optional().describe("Filter expression narrowing the results."),
  pageSize: z.number().int().positive().optional().describe("Maximum number of results to return."),
  pageToken: z.string().min(1).optional().describe("Token from a previous response's next_page_token."),
};

const deleteOperationSchema = z.object({ name: operationName, ...systemShape }).strict();

const getOperationSchema = z
  .object({
    name: operationName,
    view: z
      .enum(["CONFIG_VIEW_UNSPECIFIED", "BASIC", "FULL"])
      .optional()
      .describe("Specifies which fields of the API Config are returned. Defaults to BASIC."),
    ...systemShape,
  })
  .strict();

const patchGatewaySchema = z
  .object({
    name: resourceName,
    body: jsonBody,
    updateMask: z
      .string()
      .optional()
      .describe("Field mask selecting the Gateway fields to overwrite."),
    ...systemShape,
  })
  .strict();

const listLocationsSchema = z.object({ name: parentName, ...pagingShape, ...systemShape }).strict();

const listOperationsSchema = z.object({ name: parentName, ...pagingShape, ...systemShape }).strict();

const cancelOperationSchema = z
  .object({ name: operationName, body: jsonBody.optional(), ...systemShape })
  .strict();

const listApisSchema = z
  .object({ parent: parentName, orderBy: z.string().optional(), ...pagingShape, ...systemShape })
  .strict();

const createApiSchema = z
  .object({
    parent: parentName,
    body: jsonBody,
    apiId: z.string().min(1).optional().describe("Identifier to assign to the API, unique within the parent."),
    ...systemShape,
  })
  .strict();

const listApiConfigsSchema = z
  .object({
    parent: z.string().min(1).describe("Api resource name, e.g. projects/p/locations/global/apis/api-1."),
    orderBy: z.string().optional(),
    ...pagingShape,
    ...systemShape,
  })
  .strict();

const createApiConfigSchema = z
  .object({
    parent: z.string().min(1).describe("Api resource name, e.g. projects/p/locations/global/apis/api-1."),
    body: jsonBody,
    apiConfigId: z.string().min(1).optional().describe("Identifier to assign to the API Config."),
    ...systemShape,
  })
  .strict();

const listGatewaysSchema = z
  .object({
    parent: z.string().min(1).describe("Location name, e.g. projects/p/locations/global."),
    orderBy: z.string().optional(),
    ...pagingShape,
    ...systemShape,
  })
  .strict();

const createGatewaySchema = z
  .object({
    parent: z.string().min(1).describe("Location name, e.g. projects/p/locations/global."),
    body: jsonBody,
    gatewayId: z.string().min(1).optional().describe("Identifier to assign to the Gateway."),
    ...systemShape,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceName,
    requestedPolicyVersion: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)."),
    ...systemShape,
  })
  .strict();

const setIamPolicySchema = z.object({ resource: resourceName, body: jsonBody, ...systemShape }).strict();

const testIamPermissionsSchema = z.object({ resource: resourceName, body: jsonBody, ...systemShape }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "delete_operation",
      description:
        "Deletes a long-running operation. Indicates the client is no longer interested in the result; it does not cancel the operation. DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "apigateway.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed): Promise<JsonObject> =>
          client.deleteOperation(parsed.name, parsed)
        ),
    },
    {
      name: "get_operation",
      description:
        "Gets the latest state of a long-running operation so clients can poll the result. GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "apigateway.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<JsonObject> =>
          client.getOperation(parsed.name, parsed)
        ),
    },
    {
      name: "patch_gateway",
      description:
        "Updates the parameters of a single Gateway, honouring an optional field mask. PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "apigateway.projects.locations.gateways.patch",
      inputSchema: patchGatewaySchema,
      handler: (input) =>
        run(patchGatewaySchema, input, async (parsed): Promise<JsonObject> =>
          client.patchGateway(parsed.name, parsed.body, parsed)
        ),
    },
    {
      name: "list_locations",
      description:
        "Lists information about the supported locations for this service, with optional filtering and paging. GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "apigateway.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<JsonObject> =>
          client.listLocations(parsed.name, parsed)
        ),
    },
    {
      name: "list_operations",
      description:
        "Lists operations that match the specified filter for a parent resource. GET /v1/{name}/operations.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "apigateway.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<JsonObject> =>
          client.listOperations(parsed.name, parsed)
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Starts asynchronous cancellation of a long-running operation; success is not guaranteed. POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "apigateway.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<JsonObject> =>
          client.cancelOperation(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "list_apis",
      description: "Lists Apis in a given project and location. GET /v1/{parent}/apis.",
      method: "GET",
      path: "/v1/{parent}/apis",
      operationId: "apigateway.projects.locations.apis.list",
      inputSchema: listApisSchema,
      handler: (input) =>
        run(listApisSchema, input, async (parsed): Promise<JsonObject> =>
          client.listApis(parsed.parent, parsed)
        ),
    },
    {
      name: "create_api",
      description: "Creates a new Api in a given project and location. POST /v1/{parent}/apis.",
      method: "POST",
      path: "/v1/{parent}/apis",
      operationId: "apigateway.projects.locations.apis.create",
      inputSchema: createApiSchema,
      handler: (input) =>
        run(createApiSchema, input, async (parsed): Promise<JsonObject> =>
          client.createApi(parsed.parent, parsed.body, parsed)
        ),
    },
    {
      name: "list_api_configs",
      description: "Lists ApiConfigs in a given project and location. GET /v1/{parent}/configs.",
      method: "GET",
      path: "/v1/{parent}/configs",
      operationId: "apigateway.projects.locations.apis.configs.list",
      inputSchema: listApiConfigsSchema,
      handler: (input) =>
        run(listApiConfigsSchema, input, async (parsed): Promise<JsonObject> =>
          client.listApiConfigs(parsed.parent, parsed)
        ),
    },
    {
      name: "create_api_config",
      description: "Creates a new ApiConfig in a given project and location. POST /v1/{parent}/configs.",
      method: "POST",
      path: "/v1/{parent}/configs",
      operationId: "apigateway.projects.locations.apis.configs.create",
      inputSchema: createApiConfigSchema,
      handler: (input) =>
        run(createApiConfigSchema, input, async (parsed): Promise<JsonObject> =>
          client.createApiConfig(parsed.parent, parsed.body, parsed)
        ),
    },
    {
      name: "list_gateways",
      description: "Lists Gateways in a given project and location. GET /v1/{parent}/gateways.",
      method: "GET",
      path: "/v1/{parent}/gateways",
      operationId: "apigateway.projects.locations.gateways.list",
      inputSchema: listGatewaysSchema,
      handler: (input) =>
        run(listGatewaysSchema, input, async (parsed): Promise<JsonObject> =>
          client.listGateways(parsed.parent, parsed)
        ),
    },
    {
      name: "create_gateway",
      description: "Creates a new Gateway in a given project and location. POST /v1/{parent}/gateways.",
      method: "POST",
      path: "/v1/{parent}/gateways",
      operationId: "apigateway.projects.locations.gateways.create",
      inputSchema: createGatewaySchema,
      handler: (input) =>
        run(createGatewaySchema, input, async (parsed): Promise<JsonObject> =>
          client.createGateway(parsed.parent, parsed.body, parsed)
        ),
    },
    {
      name: "get_iam_policy",
      description:
        "Gets the access control policy for a resource; returns an empty policy when none is set. GET /v1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "apigateway.projects.locations.gateways.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<JsonObject> =>
          client.getIamPolicy(parsed.resource, parsed)
        ),
    },
    {
      name: "set_iam_policy",
      description:
        "Sets the access control policy on a resource, replacing any existing policy. POST /v1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "apigateway.projects.locations.gateways.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<JsonObject> =>
          client.setIamPolicy(parsed.resource, parsed.body, parsed)
        ),
    },
    {
      name: "test_iam_permissions",
      description:
        "Returns permissions that a caller has on the specified resource. POST /v1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "apigateway.projects.locations.gateways.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<JsonObject> =>
          client.testIamPermissions(parsed.resource, parsed.body, parsed)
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
