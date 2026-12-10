import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PolicyFragmentContract,
  type PolicyFragmentResponse,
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

/** Semantic MCP server exposing every operation of the policy fragment API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-22";
const SERVER_VERSION = "0.0.1";

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const idShape = { id: z.string().min(1).describe("Policy fragment resource id") };

const pagingShape = {
  top: z.number().int().positive().optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
};

const fragmentSchema = z
  .object({
    properties: z
      .object({
        description: z.string().optional().describe("Human readable description"),
        value: z.string().min(1).describe("Policy fragment XML content"),
        format: z.enum(["xml", "rawxml", "rawxml-link"]).optional().describe("Content format"),
        provisioningState: z.string().optional().describe("Provisioning state of the fragment"),
      })
      .strict(),
  })
  .strict();

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter expression"),
    orderby: z.string().optional().describe("OData order by expression"),
    ...pagingShape,
  })
  .strict();

const getEntityTagSchema = z.object({ ...scopeShape, ...idShape }).strict();

const getSchema = z
  .object({
    ...scopeShape,
    ...idShape,
    format: z.enum(["xml", "rawxml", "rawxml-link"]).optional().describe("Response content format"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    ...idShape,
    fragment: fragmentSchema.describe("Policy fragment contents to apply"),
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    ...idShape,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete"),
  })
  .strict();

const listReferencesSchema = z
  .object({
    ...scopeShape,
    ...idShape,
    ...pagingShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "policy_fragment_list_by_service",
      description: "List every policy fragment of an API Management service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments",
      operationId: "PolicyFragment_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed) =>
          client.listByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            orderby: parsed.orderby,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "policy_fragment_get_entity_tag",
      description: "Read the current ETag of a policy fragment.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      operationId: "PolicyFragment_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            id: parsed.id,
          })
        ),
    },
    {
      name: "policy_fragment_get",
      description: "Read a single policy fragment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      operationId: "PolicyFragment_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            id: parsed.id,
            format: parsed.format,
          })
        ),
    },
    {
      name: "policy_fragment_create_or_update",
      description: "Create or update a policy fragment.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      operationId: "PolicyFragment_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PolicyFragmentResponse> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            id: parsed.id,
            fragment: parsed.fragment as PolicyFragmentContract,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "policy_fragment_delete",
      description: "Delete a policy fragment.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}",
      operationId: "PolicyFragment_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<undefined> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            id: parsed.id,
            ifMatch: parsed.ifMatch,
          });
          return undefined;
        }),
    },
    {
      name: "policy_fragment_list_references",
      description: "List policy resources that reference a policy fragment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments/{id}/listReferences",
      operationId: "PolicyFragment_ListReferences",
      inputSchema: listReferencesSchema,
      handler: (input) =>
        run(listReferencesSchema, input, async (parsed) =>
          client.listReferences({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            id: parsed.id,
            top: parsed.top,
            skip: parsed.skip,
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
