import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiCollection,
  type ApiContract,
  type ApiExportResult,
  type ApiUpdateContract,
  type OperationCollection,
  type OperationContract,
  type OperationUpdateContract,
  type ProductCollection,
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

/** Semantic MCP server exposing every operation of the API entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimapis-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const APIS_PATH = `${SERVICE_BASE}/apis`;
const API_PATH = `${APIS_PATH}/{apiId}`;
const OPERATIONS_PATH = `${API_PATH}/operations`;
const OPERATION_PATH = `${OPERATIONS_PATH}/{operationId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("API identifier, unique in the current API Management service instance");

const operationIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Operation identifier within an API, unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const apiFields = { ...serviceFields, apiId: apiIdSchema };
const operationFields = { ...apiFields, operationId: operationIdSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const serviceSchema = z.object(serviceFields).strict();
const apiSchema = z.object(apiFields).strict();
const operationSchema = z.object(operationFields).strict();
const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();
const apiListSchema = z.object({ ...apiFields, ...listFields }).strict();

const parameterSchema = z
  .object({
    name: z.string(),
    type: z.string(),
    defaultValue: z.string().optional(),
    description: z.string().optional(),
    required: z.boolean().optional(),
    values: z.array(z.string()).optional(),
  })
  .strict();

const representationSchema = z
  .object({
    contentType: z.string(),
    sample: z.string().optional(),
  })
  .strict();

const requestSchema = z
  .object({
    description: z.string().optional(),
    headers: z.array(parameterSchema).optional(),
    queryParameters: z.array(parameterSchema).optional(),
    representations: z.array(representationSchema).optional(),
  })
  .strict();

const resultSchema = z
  .object({
    statusCode: z.number().int().min(100).max(599),
    description: z.string().optional(),
    representations: z.array(representationSchema).optional(),
  })
  .strict();

const authenticationSettingsSchema = z
  .object({
    oAuth2: z
      .object({
        authorizationServerId: z.string().optional(),
        scope: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionKeyParameterNamesSchema = z
  .object({
    header: z.string().optional(),
    query: z.string().optional(),
  })
  .strict();

const apiBaseFields = {
  description: z.string().optional(),
  type: z.enum(["Http", "Soap"]).optional(),
  authenticationSettings: authenticationSettingsSchema.optional(),
  subscriptionKeyParameterNames: subscriptionKeyParameterNamesSchema.optional(),
};

const apiContractSchema = z
  .object({
    name: z.string().min(1).max(300),
    path: z.string().min(0).max(400),
    serviceUrl: z.string().min(1).max(2000),
    protocols: z.array(z.enum(["Http", "Https"])),
    id: z.string().optional(),
    ...apiBaseFields,
  })
  .strict();

const apiUpdateContractSchema = z
  .object({
    name: z.string().min(1).max(300).optional(),
    path: z.string().min(0).max(400).optional(),
    serviceUrl: z.string().min(1).max(2000).optional(),
    protocols: z.array(z.enum(["Http", "Https"])).optional(),
    id: z.string().optional(),
    ...apiBaseFields,
  })
  .strict();

const operationBaseFields = {
  description: z.string().max(1000).optional(),
  request: requestSchema.optional(),
  responses: z.array(resultSchema).optional(),
  templateParameters: z.array(parameterSchema).optional(),
};

const operationContractSchema = z
  .object({
    name: z.string().min(1).max(300),
    method: z.string(),
    urlTemplate: z.string().min(1).max(1000),
    id: z.string().optional(),
    ...operationBaseFields,
  })
  .strict();

const operationUpdateContractSchema = z
  .object({
    name: z.string().min(1).max(300).optional(),
    method: z.string().optional(),
    urlTemplate: z.string().min(1).max(1000).optional(),
    id: z.string().optional(),
    ...operationBaseFields,
  })
  .strict();

const policySchema = z.string().min(1).describe("The policy document contents (XML)");

const apiDeleteSchema = z.object({ ...apiFields, ifMatch: ifMatchSchema }).strict();
const operationDeleteSchema = z.object({ ...operationFields, ifMatch: ifMatchSchema }).strict();
const apiPolicyPutSchema = z
  .object({ ...apiFields, ifMatch: ifMatchSchema, policy: policySchema })
  .strict();
const operationPolicyPutSchema = z
  .object({ ...operationFields, ifMatch: ifMatchSchema, policy: policySchema })
  .strict();
const apiUpdateSchema = z
  .object({ ...apiFields, ifMatch: ifMatchSchema, body: apiUpdateContractSchema })
  .strict();
const apiCreateSchema = z
  .object({ ...apiFields, ifMatch: ifMatchSchema.optional(), body: apiContractSchema })
  .strict();
const operationUpdateSchema = z
  .object({ ...operationFields, ifMatch: ifMatchSchema, body: operationUpdateContractSchema })
  .strict();
const operationCreateSchema = z
  .object({ ...operationFields, body: operationContractSchema })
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

function serviceArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function apiArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiId: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; apiId: string } {
  return { ...serviceArgs(parsed), apiId: parsed.apiId };
}

function operationArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiId: string;
  operationId: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiId: string;
  operationId: string;
} {
  return { ...apiArgs(parsed), operationId: parsed.operationId };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "apis_list_by_service",
      description:
        "Lists all APIs of the API Management service instance from GET .../service/{serviceName}/apis, with optional OData filter, top and skip.",
      method: "GET",
      path: APIS_PATH,
      operationId: "Apis_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<ApiCollection> =>
          client.apisListByService(serviceArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "apis_delete",
      description:
        "Deletes the specified API of the API Management service instance: DELETE .../apis/{apiId}. Requires If-Match.",
      method: "DELETE",
      path: API_PATH,
      operationId: "Apis_Delete",
      inputSchema: apiDeleteSchema,
      handler: (input) =>
        run(apiDeleteSchema, input, async (parsed): Promise<string> => {
          await client.apisDelete(apiArgs(parsed), parsed.ifMatch, { apiVersion: parsed.apiVersion });
          return "204 No Content: API deleted";
        }),
    },
    {
      name: "apis_get",
      description: "Gets the details of the API specified by its identifier: GET .../apis/{apiId}.",
      method: "GET",
      path: API_PATH,
      operationId: "Apis_Get",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed): Promise<ApiContract> =>
          client.apisGet(apiArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "apis_update",
      description: "Updates the specified API of the API Management service instance: PATCH .../apis/{apiId}.",
      method: "PATCH",
      path: API_PATH,
      operationId: "Apis_Update",
      inputSchema: apiUpdateSchema,
      handler: (input) =>
        run(apiUpdateSchema, input, async (parsed): Promise<string> => {
          await client.apisUpdate(
            apiArgs(parsed),
            parsed.body as ApiUpdateContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "204 No Content: API updated";
        }),
    },
    {
      name: "apis_create_or_update",
      description: "Creates a new API or updates an existing one: PUT .../apis/{apiId}.",
      method: "PUT",
      path: API_PATH,
      operationId: "Apis_CreateOrUpdate",
      inputSchema: apiCreateSchema,
      handler: (input) =>
        run(apiCreateSchema, input, async (parsed): Promise<string> => {
          await client.apisCreateOrUpdate(
            apiArgs(parsed),
            parsed.body as ApiContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "API created or updated";
        }),
    },
    {
      name: "api_operations_list_by_apis",
      description:
        "Lists a collection of the operations for the specified API: GET .../apis/{apiId}/operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ApiOperations_ListByApis",
      inputSchema: apiListSchema,
      handler: (input) =>
        run(apiListSchema, input, async (parsed): Promise<OperationCollection> =>
          client.apiOperationsListByApis(apiArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_operations_delete",
      description: "Deletes the specified operation: DELETE .../operations/{operationId}. Requires If-Match.",
      method: "DELETE",
      path: OPERATION_PATH,
      operationId: "ApiOperations_Delete",
      inputSchema: operationDeleteSchema,
      handler: (input) =>
        run(operationDeleteSchema, input, async (parsed): Promise<string> => {
          await client.apiOperationsDelete(operationArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: operation deleted";
        }),
    },
    {
      name: "api_operations_get",
      description: "Gets the details of the API Operation specified by its identifier: GET .../operations/{operationId}.",
      method: "GET",
      path: OPERATION_PATH,
      operationId: "ApiOperations_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<OperationContract> =>
          client.apiOperationsGet(operationArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_operations_update",
      description: "Updates the details of the operation specified by its identifier: PATCH .../operations/{operationId}.",
      method: "PATCH",
      path: OPERATION_PATH,
      operationId: "ApiOperations_Update",
      inputSchema: operationUpdateSchema,
      handler: (input) =>
        run(operationUpdateSchema, input, async (parsed): Promise<string> => {
          await client.apiOperationsUpdate(
            operationArgs(parsed),
            parsed.body as OperationUpdateContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "204 No Content: operation updated";
        }),
    },
    {
      name: "api_operations_create_or_update",
      description: "Creates a new API operation or updates an existing one: PUT .../operations/{operationId}.",
      method: "PUT",
      path: OPERATION_PATH,
      operationId: "ApiOperations_CreateOrUpdate",
      inputSchema: operationCreateSchema,
      handler: (input) =>
        run(operationCreateSchema, input, async (parsed): Promise<string> => {
          await client.apiOperationsCreateOrUpdate(
            operationArgs(parsed),
            parsed.body as OperationContract,
            { apiVersion: parsed.apiVersion }
          );
          return "Operation created or updated";
        }),
    },
    {
      name: "api_operations_policy_delete",
      description:
        "Deletes the policy configuration at the API Operation level: DELETE .../operations/{operationId}/policy.",
      method: "DELETE",
      path: `${OPERATION_PATH}/policy`,
      operationId: "ApiOperationsPolicy_Delete",
      inputSchema: operationDeleteSchema,
      handler: (input) =>
        run(operationDeleteSchema, input, async (parsed): Promise<string> => {
          await client.apiOperationsPolicyDelete(operationArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: operation policy deleted";
        }),
    },
    {
      name: "api_operations_policy_get",
      description: "Gets the policy configuration at the API Operation level: GET .../operations/{operationId}/policy.",
      method: "GET",
      path: `${OPERATION_PATH}/policy`,
      operationId: "ApiOperationsPolicy_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<string> =>
          client.apiOperationsPolicyGet(operationArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_operations_policy_create_or_update",
      description:
        "Creates or updates the policy configuration for the API Operation level: PUT .../operations/{operationId}/policy.",
      method: "PUT",
      path: `${OPERATION_PATH}/policy`,
      operationId: "ApiOperationsPolicy_CreateOrUpdate",
      inputSchema: operationPolicyPutSchema,
      handler: (input) =>
        run(operationPolicyPutSchema, input, async (parsed): Promise<string> => {
          await client.apiOperationsPolicyCreateOrUpdate(
            operationArgs(parsed),
            parsed.policy,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "Operation policy created or updated";
        }),
    },
    {
      name: "api_policy_delete",
      description: "Deletes the policy configuration at the API level: DELETE .../apis/{apiId}/policy.",
      method: "DELETE",
      path: `${API_PATH}/policy`,
      operationId: "ApiPolicy_Delete",
      inputSchema: apiDeleteSchema,
      handler: (input) =>
        run(apiDeleteSchema, input, async (parsed): Promise<string> => {
          await client.apiPolicyDelete(apiArgs(parsed), parsed.ifMatch, { apiVersion: parsed.apiVersion });
          return "204 No Content: API policy deleted";
        }),
    },
    {
      name: "api_policy_get",
      description: "Gets the policy configuration at the API level: GET .../apis/{apiId}/policy.",
      method: "GET",
      path: `${API_PATH}/policy`,
      operationId: "ApiPolicy_Get",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed): Promise<string> =>
          client.apiPolicyGet(apiArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_policy_create_or_update",
      description: "Creates or updates the policy configuration for the API: PUT .../apis/{apiId}/policy.",
      method: "PUT",
      path: `${API_PATH}/policy`,
      operationId: "ApiPolicy_CreateOrUpdate",
      inputSchema: apiPolicyPutSchema,
      handler: (input) =>
        run(apiPolicyPutSchema, input, async (parsed): Promise<string> => {
          await client.apiPolicyCreateOrUpdate(apiArgs(parsed), parsed.policy, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "API policy created or updated";
        }),
    },
    {
      name: "api_products_list_by_apis",
      description: "Lists all API associated products: GET .../apis/{apiId}/products.",
      method: "GET",
      path: `${API_PATH}/products`,
      operationId: "ApiProducts_ListByApis",
      inputSchema: apiListSchema,
      handler: (input) =>
        run(apiListSchema, input, async (parsed): Promise<ProductCollection> =>
          client.apiProductsListByApis(apiArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_export_get",
      description: "Exports the API definition with full metadata: GET .../apis/{apiId}?export=true.",
      method: "GET",
      path: `${API_PATH}?export=true`,
      operationId: "ApiExport_Get",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed): Promise<ApiExportResult> =>
          client.apiExportGet(apiArgs(parsed), { apiVersion: parsed.apiVersion })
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
