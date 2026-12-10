import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PolicyCollection,
  type PolicyContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-21";
const SERVER_VERSION = "0.0.1";

const resourcePathSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const policyPathSchema = resourcePathSchema
  .extend({
    policyId: z.string().min(1).describe("Policy identifier, typically `policy` for the global policy"),
  })
  .strict();

const listSchema = resourcePathSchema;

const getEntityTagSchema = policyPathSchema;

const getSchema = policyPathSchema;

const policyContractSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource identifier returned by the service"),
    name: z.string().min(1).optional().describe("Resource name returned by the service"),
    type: z.string().min(1).optional().describe("Resource type returned by the service"),
    properties: z
      .object({
        value: z.string().describe("Policy document contents (XML)"),
        format: z
          .string()
          .min(1)
          .optional()
          .describe("Policy document format, e.g. `xml` or `rawxml`"),
      })
      .strict()
      .describe("Policy contract properties"),
  })
  .strict();

const createOrUpdateSchema = policyPathSchema
  .extend({
    body: policyContractSchema,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("`If-Match` entity tag; use `*` to force the update"),
  })
  .strict();

const deleteSchema = policyPathSchema
  .extend({
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("`If-Match` entity tag; use `*` to force the delete"),
  })
  .strict();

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
      name: "list_policies",
      description:
        "List every global policy definition of the API Management service (GET .../service/{serviceName}/policies).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies",
      operationId: "Policy_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PolicyCollection> => client.listPolicies(parsed)),
    },
    {
      name: "get_policy_entity_tag",
      description:
        "Read the ETag entity state of the global policy without fetching its body (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      operationId: "Policy_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<string> =>
          (await client.getPolicyEntityTag(parsed)) ?? ""
        ),
    },
    {
      name: "get_policy",
      description: "Get the global policy definition of the API Management service (GET .../policies/{policyId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      operationId: "Policy_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PolicyContract> => client.getPolicy(parsed)),
    },
    {
      name: "create_or_update_policy",
      description:
        "Create or update the global policy configuration of the API Management service (PUT .../policies/{policyId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      operationId: "Policy_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PolicyContract> => {
          const { body, ifMatch, ...path } = parsed;
          return client.createOrUpdatePolicy(path, body, { ifMatch });
        }),
    },
    {
      name: "delete_policy",
      description: "Delete the global policy configuration of the API Management service (DELETE .../policies/{policyId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}",
      operationId: "Policy_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          const { ifMatch, ...path } = parsed;
          await client.deletePolicy(path, { ifMatch });
          return "deleted";
        }),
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
