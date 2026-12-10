import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationListResult,
  type Service,
  type ServiceCollection,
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

/** Semantic MCP server exposing every operation of the Azure API Center provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2023-07-01-preview";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]{1,128}$/)
  .describe("Azure subscription id");

const resourceGroupName = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._()\-]{1,90}$/)
  .describe("Azure resource group name");

const serviceName = z
  .string()
  .min(1)
  .regex(/^[a-zA-Z0-9-]{1,64}$/)
  .describe("API Center service name");

const provisioningState = z.enum(["Succeeded", "Failed", "Canceled"]);

const serviceProperties = z
  .object({ provisioningState: provisioningState.optional() })
  .strict();

const managedServiceIdentity = z
  .object({
    type: z.string().optional(),
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    userAssignedIdentities: z.record(z.record(z.string())).optional(),
  })
  .strict();

const serviceBody = z
  .object({
    properties: serviceProperties.optional(),
    identity: managedServiceIdentity.optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const serviceUpdateBody = z.object({ properties: serviceProperties.optional() }).strict();

const operationsListSchema = z.object({}).strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionId.optional() }).strict();

const listByResourceGroupSchema = z
  .object({ resourceGroupName, subscriptionId: subscriptionId.optional() })
  .strict();

const serviceTargetSchema = z
  .object({ resourceGroupName, serviceName, subscriptionId: subscriptionId.optional() })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    body: serviceBody,
    subscriptionId: subscriptionId.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    body: serviceUpdateBody,
    subscriptionId: subscriptionId.optional(),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "List the operations available on the Microsoft.ApiCenter resource provider (GET /providers/Microsoft.ApiCenter/operations).",
      method: "GET",
      path: "/providers/Microsoft.ApiCenter/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "services_list_by_subscription",
      description:
        "List API Center services within an Azure subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services",
      operationId: "Services_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<ServiceCollection> => client.servicesListBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "services_list_by_resource_group",
      description:
        "List API Center services inside a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services",
      operationId: "Services_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ServiceCollection> =>
            client.servicesListByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "services_get",
      description:
        "Get a single API Center service by name (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      operationId: "Services_Get",
      inputSchema: serviceTargetSchema,
      handler: (input) =>
        run(
          serviceTargetSchema,
          input,
          async (parsed): Promise<Service> =>
            client.servicesGet(parsed.resourceGroupName, parsed.serviceName, parsed.subscriptionId)
        ),
    },
    {
      name: "services_create_or_update",
      description:
        "Create or replace an API Center service (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      operationId: "Services_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Service> =>
            client.servicesCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.serviceName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "services_update",
      description:
        "Patch an existing API Center service (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      operationId: "Services_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<Service> =>
            client.servicesUpdate(
              parsed.resourceGroupName,
              parsed.serviceName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "services_delete",
      description:
        "Delete an API Center service (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      operationId: "Services_Delete",
      inputSchema: serviceTargetSchema,
      handler: (input) =>
        run(
          serviceTargetSchema,
          input,
          async (parsed): Promise<{ deleted: boolean }> => {
            await client.servicesDelete(parsed.resourceGroupName, parsed.serviceName, parsed.subscriptionId);
            return { deleted: true };
          }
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
