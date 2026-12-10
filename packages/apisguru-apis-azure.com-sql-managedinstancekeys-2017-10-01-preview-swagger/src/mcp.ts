import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagedInstanceKey,
  type ManagedInstanceKeyListResult,
  type ServerKeyType,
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

/** Semantic MCP server exposing every operation of the managed instance keys API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-managedinstancekeys-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys";
const KEY_PATH = `${KEYS_PATH}/{keyName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2017-10-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance");

const keyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the managed instance key, e.g. someVault_someKey_01234567890123456789012345678901");

const serverKeyTypeSchema = z
  .enum(["ServiceManaged", "AzureKeyVault"])
  .describe("The key type like 'ServiceManaged' or 'AzureKeyVault'");

const managedInstanceKeyPropertiesSchema = z
  .object({
    creationDate: z.string().optional().describe("The key creation date"),
    serverKeyType: serverKeyTypeSchema,
    thumbprint: z.string().optional().describe("Thumbprint of the key"),
    uri: z
      .string()
      .optional()
      .describe("The URI of the key. Required when the server key type is AzureKeyVault"),
  })
  .strict();

const managedInstanceKeySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    kind: z.string().optional().describe("Kind of encryption protector"),
    properties: managedInstanceKeyPropertiesSchema
      .optional()
      .describe("Properties of the managed instance key"),
  })
  .strict();

const instanceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    $filter: z
      .string()
      .optional()
      .describe("An OData filter expression that filters elements in the collection"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const keySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    keyName: keyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    keyName: keyNameSchema,
    body: managedInstanceKeySchema.describe("The requested managed instance key resource state"),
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
      name: "managed_instance_keys_list_by_instance",
      description:
        "Gets a list of managed instance keys for a managed instance from GET " +
        `${KEYS_PATH}. Supports an OData $filter expression.`,
      method: "GET",
      path: KEYS_PATH,
      operationId: "ManagedInstanceKeys_ListByInstance",
      inputSchema: listByInstanceSchema,
      handler: (input) =>
        run(listByInstanceSchema, input, async (parsed): Promise<ManagedInstanceKeyListResult> =>
          client.listByInstance({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managedInstanceName: parsed.managedInstanceName,
            filter: parsed.$filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_instance_keys_get",
      description: `Gets a managed instance key by name from GET ${KEY_PATH}.`,
      method: "GET",
      path: KEY_PATH,
      operationId: "ManagedInstanceKeys_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<ManagedInstanceKey> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managedInstanceName: parsed.managedInstanceName,
            keyName: parsed.keyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_instance_keys_create_or_update",
      description: `Creates or updates a managed instance key from PUT ${KEY_PATH}.`,
      method: "PUT",
      path: KEY_PATH,
      operationId: "ManagedInstanceKeys_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ManagedInstanceKey> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managedInstanceName: parsed.managedInstanceName,
            keyName: parsed.keyName,
            body: {
              ...parsed.body,
              properties: parsed.body.properties
                ? {
                    ...parsed.body.properties,
                    serverKeyType: parsed.body.properties.serverKeyType as ServerKeyType,
                  }
                : undefined,
            },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_instance_keys_delete",
      description: `Deletes the managed instance key with the given name from DELETE ${KEY_PATH}.`,
      method: "DELETE",
      path: KEY_PATH,
      operationId: "ManagedInstanceKeys_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<ManagedInstanceKey | undefined> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managedInstanceName: parsed.managedInstanceName,
            keyName: parsed.keyName,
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
