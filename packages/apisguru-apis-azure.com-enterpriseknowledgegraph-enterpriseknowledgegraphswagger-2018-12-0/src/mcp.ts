import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EnterpriseKnowledgeGraph,
  type EnterpriseKnowledgeGraphResponseList,
  type OperationEntityListResult,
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

/** Semantic MCP server exposing every operation of the Enterprise Knowledge Graph API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-enterpriseknowledgegraph-enterpriseknowledgegraphswagger-2018-12-0";
const SERVER_VERSION = "2018-12-03";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
  .describe("The name of the EnterpriseKnowledgeGraph resource group");
const resourceName = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
  .describe("The name of the EnterpriseKnowledgeGraph resource");
const skipToken = z.string().min(1).optional().describe("Opaque continuation token for the next page");
const skuName = z.enum(["F0", "S1"]).describe("The SKU name of the Enterprise Knowledge Graph account");
const provisioningState = z
  .enum(["Creating", "Deleting", "Failed", "Succeeded"])
  .describe("The provisioning state reported by the service");

const enterpriseKnowledgeGraphBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Azure region of the resource"),
    sku: z.object({ name: skuName }).strict().optional(),
    tags: z.record(z.string()).optional().describe("Resource tags as key/value pairs"),
    properties: z
      .object({
        description: z.string().optional().describe("The description of the EnterpriseKnowledgeGraph"),
        metadata: z.record(z.unknown()).optional().describe("Metadata of the resource"),
        provisioningState: provisioningState.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationsListSchema = z.object({}).strict();
const listSchema = z.object({ subscriptionId, skipToken }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, skipToken }).strict();
const resourceKeySchema = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
const resourceWriteSchema = z
  .object({ subscriptionId, resourceGroupName, resourceName, body: enterpriseKnowledgeGraphBody })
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

function toBody(parsed: z.infer<typeof enterpriseKnowledgeGraphBody>): EnterpriseKnowledgeGraph {
  return parsed;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "List all available Enterprise Knowledge Graph service operations from GET /providers/Microsoft.EnterpriseKnowledgeGraph/operations.",
      method: "GET",
      path: "/providers/Microsoft.EnterpriseKnowledgeGraph/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (): Promise<OperationEntityListResult> => client.listOperations()
        ),
    },
    {
      name: "enterprise_knowledge_graph_list",
      description:
        "Return every Enterprise Knowledge Graph service resource of a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.EnterpriseKnowledgeGraph/services).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EnterpriseKnowledgeGraph/services",
      operationId: "EnterpriseKnowledgeGraph_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<EnterpriseKnowledgeGraphResponseList> =>
            client.list({ subscriptionId: parsed.subscriptionId, skipToken: parsed.skipToken })
        ),
    },
    {
      name: "enterprise_knowledge_graph_list_by_resource_group",
      description:
        "Return every Enterprise Knowledge Graph service resource of a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services",
      operationId: "EnterpriseKnowledgeGraph_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<EnterpriseKnowledgeGraphResponseList> =>
            client.listByResourceGroup(
              parsed.resourceGroupName,
              { subscriptionId: parsed.subscriptionId, skipToken: parsed.skipToken }
            )
        ),
    },
    {
      name: "enterprise_knowledge_graph_delete",
      description: "Delete an Enterprise Knowledge Graph service from its resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
      operationId: "EnterpriseKnowledgeGraph_Delete",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(resourceKeySchema, input, async (parsed): Promise<void> => {
          await client.remove(parsed);
        }),
    },
    {
      name: "enterprise_knowledge_graph_get",
      description: "Return the Enterprise Knowledge Graph service identified by resource group and resource name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
      operationId: "EnterpriseKnowledgeGraph_Get",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(resourceKeySchema, input, async (parsed): Promise<EnterpriseKnowledgeGraph> => client.get(parsed)),
    },
    {
      name: "enterprise_knowledge_graph_update",
      description: "Patch an existing Enterprise Knowledge Graph service resource.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
      operationId: "EnterpriseKnowledgeGraph_Update",
      inputSchema: resourceWriteSchema,
      handler: (input) =>
        run(resourceWriteSchema, input, async (parsed): Promise<EnterpriseKnowledgeGraph> =>
          client.update(parsed, toBody(parsed.body))
        ),
    },
    {
      name: "enterprise_knowledge_graph_create",
      description: "Create or replace an Enterprise Knowledge Graph service resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}",
      operationId: "EnterpriseKnowledgeGraph_Create",
      inputSchema: resourceWriteSchema,
      handler: (input) =>
        run(resourceWriteSchema, input, async (parsed): Promise<EnterpriseKnowledgeGraph> =>
          client.create(parsed, toBody(parsed.body))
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
