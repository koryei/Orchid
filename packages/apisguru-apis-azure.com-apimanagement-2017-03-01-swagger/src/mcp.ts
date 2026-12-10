import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PolicyCollection,
  type PolicyContract,
  type PolicySnippetsCollection,
  type RegionListResult,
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

/** Semantic MCP server exposing every operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const POLICY_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}";
const POLICY_SNIPPETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policySnippets";
const REGIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/regions";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");
const policyId = z.string().min(1).describe("The identifier of the Policy");
const scope = z
  .enum(["Tenant", "Product", "Api", "Operation", "All"])
  .optional()
  .describe("Policy scope filter");
const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const policyListSchema = z.object({ ...serviceFields, scope }).strict();

const policyGetSchema = z.object({ ...serviceFields, policyId }).strict();

const policyDeleteSchema = z.object({ ...serviceFields, policyId, ifMatch }).strict();

const policyContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: z
      .object({
        policyContent: z.string().describe("Json escaped XML encoded contents of the Policy"),
      })
      .describe("Policy contract properties"),
  })
  .strict();

const policyCreateOrUpdateSchema = z
  .object({
    ...serviceFields,
    policyId,
    body: policyContractSchema.describe("The policy contents to apply"),
    ifMatch,
    contentType: z
      .enum(["application/json", "application/vnd.ms-azure-apim.policy+xml", "application/vnd.ms-azure-apim.policy.raw+xml"])
      .optional()
      .describe("Media type of the policy payload"),
  })
  .strict();

const policySnippetsSchema = z.object({ ...serviceFields, scope }).strict();

const regionsSchema = z.object({ ...serviceFields }).strict();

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
      name: "policy_list_by_service",
      description:
        "Lists all the Global Policy definitions of the Api Management service, optionally filtered by policy scope.",
      method: "GET",
      path: POLICY_LIST_PATH,
      operationId: "Policy_ListByService",
      inputSchema: policyListSchema,
      handler: (input) =>
        run(policyListSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.policiesList(parsed)
        ),
    },
    {
      name: "policy_delete",
      description:
        "Deletes the global policy configuration of the Api Management service. Requires an If-Match entity state version.",
      method: "DELETE",
      path: POLICY_ITEM_PATH,
      operationId: "Policy_Delete",
      inputSchema: policyDeleteSchema,
      handler: (input) =>
        run(policyDeleteSchema, input, async (parsed): Promise<string> => {
          await client.policyDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "policy_get",
      description: "Get the Global policy definition of the Api Management service.",
      method: "GET",
      path: POLICY_ITEM_PATH,
      operationId: "Policy_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed): Promise<PolicyContract> => client.policyGet(parsed)),
    },
    {
      name: "policy_create_or_update",
      description:
        "Creates or updates the global policy configuration of the Api Management service.",
      method: "PUT",
      path: POLICY_ITEM_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: policyCreateOrUpdateSchema,
      handler: (input) =>
        run(policyCreateOrUpdateSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyCreateOrUpdate(parsed)
        ),
    },
    {
      name: "policy_snippets_list_by_service",
      description: "Lists all policy snippets available for the Api Management service.",
      method: "GET",
      path: POLICY_SNIPPETS_PATH,
      operationId: "PolicySnippets_ListByService",
      inputSchema: policySnippetsSchema,
      handler: (input) =>
        run(policySnippetsSchema, input, async (parsed): Promise<PolicySnippetsCollection> =>
          client.policySnippetsList(parsed)
        ),
    },
    {
      name: "regions_list_by_service",
      description: "Lists all azure regions in which the Api Management service exists.",
      method: "GET",
      path: REGIONS_PATH,
      operationId: "Regions_ListByService",
      inputSchema: regionsSchema,
      handler: (input) =>
        run(regionsSchema, input, async (parsed): Promise<RegionListResult> =>
          client.regionsList(parsed)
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
