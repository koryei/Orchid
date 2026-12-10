import { z } from "zod";
import {
  ApiError,
  ApimApisClient,
  type ApiCollection,
  type ApiContract,
  type ApiExportResult,
  type ClientOptions,
  type ExportFormat,
  type JsonObject,
  type OperationCollection,
  type OperationContract,
  type PolicyCollection,
  type PolicyContract,
  type ProductCollection,
  type SchemaCollection,
  type SchemaContract,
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

/** Semantic MCP server exposing every operation of the Apis API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimapis";
const SERVER_VERSION = "0.0.1";

const apiId = z.string().min(1).max(256).describe("API identifier, unique in the service instance");
const operationId = z.string().min(1).max(256).describe("Operation identifier within the API");
const schemaId = z.string().min(1).max(256).describe("Schema identifier within the API");
const policyId = z.string().min(1).describe("Policy identifier within the API or operation");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");
const optionalIfMatch = ifMatch.optional();
const jsonBody = z.record(z.unknown()).describe("JSON request payload for the operation");
const policyBody = z
  .union([z.record(z.unknown()), z.string().min(1)])
  .describe("Policy document as JSON or as raw policy XML");
const signal = z
  .custom<AbortSignal>((value) => typeof value === "object" && value !== null && "aborted" in value)
  .optional()
  .describe("Optional abort signal forwarded to the HTTP request");

const listFields = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().positive().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
};

const exportFormat = z
  .enum([
    "application/vnd.swagger.link+json",
    "application/vnd.sun.wadl.link+json",
    "application/vnd.ms.wsdl.link+xml",
  ])
  .describe("Export format for the Accept header");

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

const emptySchema = z.object({}).strict();
const readSchema = z.object({ signal }).strict();
const listSchema = z.object({ ...listFields, signal }).strict();
const readApiSchema = z.object({ apiId, signal }).strict();
const readOperationSchema = z.object({ apiId, operationId, signal }).strict();
const readOperationPolicySchema = z.object({ apiId, operationId, policyId, signal }).strict();
const readPolicySchema = z.object({ apiId, policyId, signal }).strict();
const readSchemaIdSchema = z.object({ apiId, schemaId, signal }).strict();
const writeApiSchema = z.object({ apiId, body: jsonBody, ifMatch: optionalIfMatch, signal }).strict();
const updateApiSchema = z.object({ apiId, body: jsonBody, ifMatch, signal }).strict();
const deleteApiSchema = z.object({ apiId, ifMatch, signal }).strict();
const writeOperationSchema = z.object({ apiId, operationId, body: jsonBody, signal }).strict();
const updateOperationSchema = z.object({ apiId, operationId, body: jsonBody, ifMatch, signal }).strict();
const deleteOperationSchema = z.object({ apiId, operationId, ifMatch, signal }).strict();
const writeOperationPolicySchema = z
  .object({ apiId, operationId, policyId, policy: policyBody, ifMatch, signal })
  .strict();
const writePolicySchema = z.object({ apiId, policyId, policy: policyBody, ifMatch, signal }).strict();
const writeSchemaSchema = z.object({ apiId, schemaId, schema: jsonBody, ifMatch: optionalIfMatch, signal }).strict();
const exportSchema = z.object({ apiId, format: exportFormat, signal }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApimApisClient): readonly McpTool[] {
  return [
    {
      name: "api_list",
      description: "Lists all APIs of the API Management service instance (GET /apis).",
      method: "GET",
      path: "/apis",
      operationId: "Api_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApiCollection> =>
          client.listApis({ filter: parsed.filter, top: parsed.top, skip: parsed.skip }, { signal: parsed.signal })
        ),
    },
    {
      name: "api_get",
      description: "Gets the details of the API specified by its identifier (GET /apis/{apiId}).",
      method: "GET",
      path: "/apis/{apiId}",
      operationId: "Api_Get",
      inputSchema: readApiSchema,
      handler: (input) =>
        run(readApiSchema, input, async (parsed): Promise<ApiContract> =>
          client.getApi(parsed.apiId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_create_or_update",
      description: "Creates a new API or updates an existing one (PUT /apis/{apiId}).",
      method: "PUT",
      path: "/apis/{apiId}",
      operationId: "Api_CreateOrUpdate",
      inputSchema: writeApiSchema,
      handler: (input) =>
        run(writeApiSchema, input, async (parsed): Promise<ApiContract> =>
          client.createOrUpdateApi(parsed.apiId, parsed.body as JsonObject, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_update",
      description: "Updates the specified API of the service instance (PATCH /apis/{apiId}).",
      method: "PATCH",
      path: "/apis/{apiId}",
      operationId: "Api_Update",
      inputSchema: updateApiSchema,
      handler: (input) =>
        run(updateApiSchema, input, async (parsed): Promise<void> =>
          client.updateApi(parsed.apiId, parsed.body as JsonObject, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_delete",
      description: "Deletes the specified API of the service instance (DELETE /apis/{apiId}).",
      method: "DELETE",
      path: "/apis/{apiId}",
      operationId: "Api_Delete",
      inputSchema: deleteApiSchema,
      handler: (input) =>
        run(deleteApiSchema, input, async (parsed): Promise<void> =>
          client.deleteApi(parsed.apiId, { ifMatch: parsed.ifMatch, signal: parsed.signal })
        ),
    },
    {
      name: "api_operation_list_by_api",
      description: "Lists a collection of the operations for the specified API (GET /apis/{apiId}/operations).",
      method: "GET",
      path: "/apis/{apiId}/operations",
      operationId: "ApiOperation_ListByApi",
      inputSchema: z.object({ apiId, ...listFields, signal }).strict(),
      handler: (input) =>
        run(
          z.object({ apiId, ...listFields, signal }).strict(),
          input,
          async (parsed): Promise<OperationCollection> =>
            client.listOperations(
              parsed.apiId,
              { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
              { signal: parsed.signal }
            )
        ),
    },
    {
      name: "api_operation_get",
      description: "Gets the details of the API operation specified by its identifier.",
      method: "GET",
      path: "/apis/{apiId}/operations/{operationId}",
      operationId: "ApiOperation_Get",
      inputSchema: readOperationSchema,
      handler: (input) =>
        run(readOperationSchema, input, async (parsed): Promise<OperationContract> =>
          client.getOperation(parsed.apiId, parsed.operationId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_operation_create_or_update",
      description: "Creates a new operation in the API or updates an existing one.",
      method: "PUT",
      path: "/apis/{apiId}/operations/{operationId}",
      operationId: "ApiOperation_CreateOrUpdate",
      inputSchema: writeOperationSchema,
      handler: (input) =>
        run(writeOperationSchema, input, async (parsed): Promise<OperationContract> =>
          client.createOrUpdateOperation(parsed.apiId, parsed.operationId, parsed.body as JsonObject, {
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_operation_update",
      description: "Updates the details of an operation in the API.",
      method: "PATCH",
      path: "/apis/{apiId}/operations/{operationId}",
      operationId: "ApiOperation_Update",
      inputSchema: updateOperationSchema,
      handler: (input) =>
        run(updateOperationSchema, input, async (parsed): Promise<void> =>
          client.updateOperation(parsed.apiId, parsed.operationId, parsed.body as JsonObject, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_operation_delete",
      description: "Deletes the specified operation in the API.",
      method: "DELETE",
      path: "/apis/{apiId}/operations/{operationId}",
      operationId: "ApiOperation_Delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed): Promise<void> =>
          client.deleteOperation(parsed.apiId, parsed.operationId, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_operation_policy_list_by_operation",
      description: "Get the list of policy configuration at the API operation level.",
      method: "GET",
      path: "/apis/{apiId}/operations/{operationId}/policies",
      operationId: "ApiOperationPolicy_ListByOperation",
      inputSchema: z.object({ apiId, operationId, signal }).strict(),
      handler: (input) =>
        run(z.object({ apiId, operationId, signal }).strict(), input, async (parsed): Promise<PolicyCollection> =>
          client.listOperationPolicies(parsed.apiId, parsed.operationId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_operation_policy_get",
      description: "Get the policy configuration at the API operation level.",
      method: "GET",
      path: "/apis/{apiId}/operations/{operationId}/policies/{policyId}",
      operationId: "ApiOperationPolicy_Get",
      inputSchema: readOperationPolicySchema,
      handler: (input) =>
        run(readOperationPolicySchema, input, async (parsed): Promise<PolicyContract> =>
          client.getOperationPolicy(parsed.apiId, parsed.operationId, parsed.policyId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_operation_policy_create_or_update",
      description: "Creates or updates policy configuration for the API operation level.",
      method: "PUT",
      path: "/apis/{apiId}/operations/{operationId}/policies/{policyId}",
      operationId: "ApiOperationPolicy_CreateOrUpdate",
      inputSchema: writeOperationPolicySchema,
      handler: (input) =>
        run(writeOperationPolicySchema, input, async (parsed): Promise<PolicyContract> =>
          client.createOrUpdateOperationPolicy(
            parsed.apiId,
            parsed.operationId,
            parsed.policyId,
            parsed.policy as PolicyContract,
            { ifMatch: parsed.ifMatch, signal: parsed.signal }
          )
        ),
    },
    {
      name: "api_operation_policy_delete",
      description: "Deletes the policy configuration at the API operation.",
      method: "DELETE",
      path: "/apis/{apiId}/operations/{operationId}/policies/{policyId}",
      operationId: "ApiOperationPolicy_Delete",
      inputSchema: z.object({ apiId, operationId, policyId, ifMatch, signal }).strict(),
      handler: (input) =>
        run(z.object({ apiId, operationId, policyId, ifMatch, signal }).strict(), input, async (parsed): Promise<void> =>
          client.deleteOperationPolicy(parsed.apiId, parsed.operationId, parsed.policyId, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_product_list_by_apis",
      description: "Lists all products which the API is part of.",
      method: "GET",
      path: "/apis/{apiId}/products",
      operationId: "ApiProduct_ListByApis",
      inputSchema: z.object({ apiId, ...listFields, signal }).strict(),
      handler: (input) =>
        run(z.object({ apiId, ...listFields, signal }).strict(), input, async (parsed): Promise<ProductCollection> =>
          client.listApiProducts(
            parsed.apiId,
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
            { signal: parsed.signal }
          )
        ),
    },
    {
      name: "api_policy_list_by_api",
      description: "Get the policy configuration at the API level.",
      method: "GET",
      path: "/apis/{apiId}/policies",
      operationId: "ApiPolicy_ListByApi",
      inputSchema: readApiSchema,
      handler: (input) =>
        run(readApiSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.listApiPolicies(parsed.apiId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_policy_get",
      description: "Get the policy configuration at the API level by policy identifier.",
      method: "GET",
      path: "/apis/{apiId}/policies/{policyId}",
      operationId: "ApiPolicy_Get",
      inputSchema: readPolicySchema,
      handler: (input) =>
        run(readPolicySchema, input, async (parsed): Promise<PolicyContract> =>
          client.getApiPolicy(parsed.apiId, parsed.policyId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_policy_create_or_update",
      description: "Creates or updates policy configuration for the API.",
      method: "PUT",
      path: "/apis/{apiId}/policies/{policyId}",
      operationId: "ApiPolicy_CreateOrUpdate",
      inputSchema: writePolicySchema,
      handler: (input) =>
        run(writePolicySchema, input, async (parsed): Promise<PolicyContract> =>
          client.createOrUpdateApiPolicy(
            parsed.apiId,
            parsed.policyId,
            parsed.policy as PolicyContract,
            { ifMatch: parsed.ifMatch, signal: parsed.signal }
          )
        ),
    },
    {
      name: "api_policy_delete",
      description: "Deletes the policy configuration at the API level.",
      method: "DELETE",
      path: "/apis/{apiId}/policies/{policyId}",
      operationId: "ApiPolicy_Delete",
      inputSchema: z.object({ apiId, policyId, ifMatch, signal }).strict(),
      handler: (input) =>
        run(z.object({ apiId, policyId, ifMatch, signal }).strict(), input, async (parsed): Promise<void> =>
          client.deleteApiPolicy(parsed.apiId, parsed.policyId, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_schema_list_by_api",
      description: "Get the schema configuration at the API level.",
      method: "GET",
      path: "/apis/{apiId}/schemas",
      operationId: "ApiSchema_ListByApi",
      inputSchema: readApiSchema,
      handler: (input) =>
        run(readApiSchema, input, async (parsed): Promise<SchemaCollection> =>
          client.listApiSchemas(parsed.apiId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_schema_get",
      description: "Get the schema configuration at the API level by schema identifier.",
      method: "GET",
      path: "/apis/{apiId}/schemas/{schemaId}",
      operationId: "ApiSchema_Get",
      inputSchema: readSchemaIdSchema,
      handler: (input) =>
        run(readSchemaIdSchema, input, async (parsed): Promise<SchemaContract> =>
          client.getApiSchema(parsed.apiId, parsed.schemaId, { signal: parsed.signal })
        ),
    },
    {
      name: "api_schema_create_or_update",
      description: "Creates or updates schema configuration for the API.",
      method: "PUT",
      path: "/apis/{apiId}/schemas/{schemaId}",
      operationId: "ApiSchema_CreateOrUpdate",
      inputSchema: writeSchemaSchema,
      handler: (input) =>
        run(writeSchemaSchema, input, async (parsed): Promise<SchemaContract> =>
          client.createOrUpdateApiSchema(parsed.apiId, parsed.schemaId, parsed.schema as JsonObject, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_schema_delete",
      description: "Deletes the schema configuration at the API level.",
      method: "DELETE",
      path: "/apis/{apiId}/schemas/{schemaId}",
      operationId: "ApiSchema_Delete",
      inputSchema: z.object({ apiId, schemaId, ifMatch, signal }).strict(),
      handler: (input) =>
        run(z.object({ apiId, schemaId, ifMatch, signal }).strict(), input, async (parsed): Promise<void> =>
          client.deleteApiSchema(parsed.apiId, parsed.schemaId, {
            ifMatch: parsed.ifMatch,
            signal: parsed.signal,
          })
        ),
    },
    {
      name: "api_export_get",
      description: "Exports an API definition to a storage blob link (GET /apis/{apiId}?export=true).",
      method: "GET",
      path: "/apis/{apiId}?export=true",
      operationId: "ApiExport_Get",
      inputSchema: exportSchema,
      handler: (input) =>
        run(exportSchema, input, async (parsed): Promise<ApiExportResult> =>
          client.exportApi(parsed.apiId, parsed.format as ExportFormat, { signal: parsed.signal })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApimApisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApimApisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApimApisClient());

export type { ClientOptions };
