import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Global Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-42";
const SERVER_VERSION = "2023-05-01-preview";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const ENTITY_PATH = `${COLLECTION_PATH}/{policyId}`;

const resourceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const policyFields = {
  ...resourceFields,
  policyId: z
    .enum(["policy", "global"])
    .describe("Identifier of the global policy, normally 'policy'"),
};

const listSchema = z
  .object({
    ...resourceFields,
    filter: z.string().min(1).optional().describe("OData filter expression"),
    top: z.number().int().positive().optional().describe("Maximum records to return"),
    skip: z.number().int().nonnegative().optional().describe("Records to skip"),
  })
  .strict();

const entityTagSchema = z.object({ ...policyFields }).strict();

const getSchema = z
  .object({
    ...policyFields,
    format: z
      .enum(["rawxml", "rawxml-link", "xml", "xml-link"])
      .optional()
      .describe("Export format of the policy document"),
  })
  .strict();

const policyContractSchema = z
  .object({
    properties: z
      .object({
        value: z.string().optional().describe("Policy document, XML or JSON"),
        format: z.string().optional().describe("Format of the policy document"),
      })
      .strict()
      .optional(),
  })
  .strict();

const putSchema = z
  .object({
    ...policyFields,
    body: policyContractSchema.describe("Policy contents to apply"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...policyFields,
    ifMatch: z.string().min(1).describe("Required ETag of the policy to delete"),
  })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_list_by_service",
      description:
        "List every global policy definition of an API Management service (GET .../policies).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.listPolicies({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Read the ETag of a global policy without its body (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: ENTITY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getPolicyEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
          })
        ),
    },
    {
      name: "policy_get",
      description: "Get one global policy definition of the service (GET .../policies/{policyId}).",
      method: "GET",
      path: ENTITY_PATH,
      operationId: "Policy_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PolicyContract> =>
          client.getPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            format: parsed.format,
          })
        ),
    },
    {
      name: "policy_create_or_update",
      description:
        "Create or update the global policy configuration (PUT .../policies/{policyId}).",
      method: "PUT",
      path: ENTITY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<PolicyContract> =>
          client.createOrUpdatePolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "policy_delete",
      description: "Delete the global policy configuration (DELETE .../policies/{policyId}).",
      method: "DELETE",
      path: ENTITY_PATH,
      operationId: "Policy_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deletePolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true };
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
