import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Azure API Management Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const POLICIES_PATH = `${SERVICE_BASE}/policies`;
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;
const POLICY_SNIPPETS_PATH = `${SERVICE_BASE}/policySnippets`;
const REGIONS_PATH = `${SERVICE_BASE}/regions`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const policyIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The identifier of the Policy");

const scopeSchema = z
  .enum(["Tenant", "Product", "Api", "Operation", "All"])
  .optional()
  .describe("Policy scope filter");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const policyContentSchema = z
  .object({
    contentFormat: z
      .enum(["xml", "xml-link", "rawxml", "rawxml-link"])
      .optional()
      .describe("Format of the policyContent"),
    policyContent: z.string().min(1).describe("Json escaped Xml Encoded contents of the Policy"),
  })
  .strict()
  .describe("Policy contract properties");

const policyContractSchema = z
  .object({
    properties: policyContentSchema,
  })
  .strict()
  .describe("Policy Contract details");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    policyId: policyIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyUpsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    policyId: policyIdSchema,
    body: policyContractSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policySnippetsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regionsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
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
      description: "Lists all the Global Policy definitions of the Api Management service.",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "Policy_ListByService",
      inputSchema: policyListSchema,
      handler: (input) =>
        run(policyListSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.policyListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              scope: parsed.scope,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_delete",
      description: "Deletes the global policy configuration of the Api Management Service.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policy_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.policyDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "policy_get",
      description: "Get the Global policy definition of the Api Management service.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Global policy definition in the Api Management service.",
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<EntityTagResult> =>
          client.policyGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_create_or_update",
      description: "Creates or updates the global policy configuration of the Api Management service.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: policyUpsertSchema,
      handler: (input) =>
        run(policyUpsertSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_snippets_list_by_service",
      description: "Lists all policy snippets.",
      method: "GET",
      path: POLICY_SNIPPETS_PATH,
      operationId: "PolicySnippets_ListByService",
      inputSchema: policySnippetsSchema,
      handler: (input) =>
        run(policySnippetsSchema, input, async (parsed): Promise<PolicySnippetsCollection> =>
          client.policySnippetsListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              scope: parsed.scope,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "regions_list_by_service",
      description: "Lists all azure regions in which the service exists.",
      method: "GET",
      path: REGIONS_PATH,
      operationId: "Regions_ListByService",
      inputSchema: regionsSchema,
      handler: (input) =>
        run(regionsSchema, input, async (parsed): Promise<RegionListResult> =>
          client.regionsListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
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

export type { ClientOptions };
