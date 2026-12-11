import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type HeaderResult,
  type JsonObject,
  type NamedValueResult,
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

/** Semantic MCP server exposing every operation of the NamedValue API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-48";
const SERVER_VERSION = "0.0.1";

const RESOURCE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  apiVersion: z.string().min(1).optional().describe("Override the api-version query parameter"),
};

const namedValueId = z.string().min(1).describe("Identifier of the named value");

const jsonBody = z.record(z.string(), z.unknown()).describe("Named value request payload");

const scopeSchema = z.object(scopeShape).strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData $filter expression, e.g. displayName eq 'x'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    isKeyVaultRefreshFailed: z.boolean().optional().describe("Only return named values whose refresh failed"),
  })
  .strict();

const targetSchema = z.object({ ...scopeShape, namedValueId }).strict();

const createSchema = z
  .object({ ...scopeShape, namedValueId, body: jsonBody, ifMatch: z.string().min(1).optional() })
  .strict();

const updateSchema = z.object({ ...scopeShape, namedValueId, body: jsonBody, ifMatch: z.string().min(1) }).strict();

const deleteSchema = z.object({ ...scopeShape, namedValueId, ifMatch: z.string().min(1) }).strict();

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

function flatten<T>(result: NamedValueResult<T>): Record<string, unknown> {
  return {
    status: result.status,
    etag: result.etag,
    location: result.location,
    azureAsyncOperation: result.azureAsyncOperation,
    body: result.body,
  };
}

function flattenHeaders(result: HeaderResult): Record<string, unknown> {
  return {
    status: result.status,
    etag: result.etag,
    location: result.location,
    azureAsyncOperation: result.azureAsyncOperation,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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
      name: "named_value_list_by_service",
      description: "Lists named values defined within an API Management service instance.",
      method: "GET",
      path: RESOURCE_BASE,
      operationId: "NamedValue_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          flatten(
            await client.listNamedValues({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
            })
          )
        ),
    },
    {
      name: "named_value_get_entity_tag",
      description: "Gets the entity state (ETag) version of a named value.",
      method: "HEAD",
      path: `${RESOURCE_BASE}/{namedValueId}`,
      operationId: "NamedValue_GetEntityTag",
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed) =>
          flattenHeaders(
            await client.getNamedValueEntityTag({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
            })
          )
        ),
    },
    {
      name: "named_value_get",
      description: "Gets the details of a named value by identifier (secrets excluded).",
      method: "GET",
      path: `${RESOURCE_BASE}/{namedValueId}`,
      operationId: "NamedValue_Get",
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed) =>
          flatten(
            await client.getNamedValue({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
            })
          )
        ),
    },
    {
      name: "named_value_create_or_update",
      description: "Creates or updates a named value in an API Management service instance.",
      method: "PUT",
      path: `${RESOURCE_BASE}/{namedValueId}`,
      operationId: "NamedValue_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          flatten(
            await client.createOrUpdateNamedValue({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
              body: parsed.body as JsonObject,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "named_value_update",
      description: "Updates an existing named value; requires the current ETag via If-Match.",
      method: "PATCH",
      path: `${RESOURCE_BASE}/{namedValueId}`,
      operationId: "NamedValue_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          flatten(
            await client.updateNamedValue({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
              body: parsed.body as JsonObject,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "named_value_delete",
      description: "Deletes a named value from the API Management service instance.",
      method: "DELETE",
      path: `${RESOURCE_BASE}/{namedValueId}`,
      operationId: "NamedValue_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          flattenHeaders(
            await client.deleteNamedValue({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "named_value_list_value",
      description: "Gets the secret value of a named value by identifier.",
      method: "POST",
      path: `${RESOURCE_BASE}/{namedValueId}/listValue`,
      operationId: "NamedValue_ListValue",
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed) =>
          flatten(
            await client.listNamedValueSecret({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
            })
          )
        ),
    },
    {
      name: "named_value_refresh_secret",
      description: "Refreshes the secret of a named value from its backing Key Vault.",
      method: "POST",
      path: `${RESOURCE_BASE}/{namedValueId}/refreshSecret`,
      operationId: "NamedValue_RefreshSecret",
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed) =>
          flatten(
            await client.refreshNamedValueSecret({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
              namedValueId: parsed.namedValueId,
            })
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

/** Scope schema reused by callers building their own tools. */
export const NAMED_VALUE_SCOPE_SCHEMA = scopeSchema;

export type { ClientOptions };
