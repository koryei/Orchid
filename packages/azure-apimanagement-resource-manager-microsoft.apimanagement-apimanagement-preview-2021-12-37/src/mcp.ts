import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PolicyContract } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-37";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_PATH}/{policyId}`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("API version override, defaults to 2021-12-01-preview"),
};

const policyFields = {
  ...serviceFields,
  policyId: z.string().min(1).describe("Policy identifier, e.g. 'policy' for the global policy"),
};

const policyContractSchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        value: z.string().describe("Policy document contents"),
        format: z.string().optional().describe("Policy document format, e.g. xml"),
      })
      .strict()
      .optional(),
  })
  .strict();

const listPoliciesSchema = z
  .object({
    ...serviceFields,
    filter: z.string().min(1).optional().describe("OData filter expression"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getPolicySchema = z
  .object({
    ...policyFields,
    format: z
      .enum(["xml", "rawxml", "xml-link", "rawxml-link"])
      .optional()
      .describe("Export format of the policy document"),
  })
  .strict();

const getEntityTagSchema = z.object({ ...policyFields }).strict();

const createOrUpdateSchema = z
  .object({
    ...policyFields,
    body: policyContractSchema.describe("Policy contract to create or update"),
    ifMatch: z.string().min(1).optional().describe("ETag for conditional update"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...policyFields,
    ifMatch: z.string().min(1).describe("ETag of the entity, required by the API"),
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
      description: `List the global policy definitions of an API Management service (GET ${SERVICE_PATH}).`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listPoliciesSchema,
      handler: (input) =>
        run(listPoliciesSchema, input, async (parsed) =>
          client.listPolicies({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_get_entity_tag",
      description: `Get the entity state (ETag) version of the global policy (HEAD ${POLICY_PATH}).`,
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getPolicyEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_get",
      description: `Get the global policy definition of the service (GET ${POLICY_PATH}).`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed) =>
          client.getPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            format: parsed.format,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_create_or_update",
      description: `Create or update the global policy configuration (PUT ${POLICY_PATH}).`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PolicyContract> =>
          client.createOrUpdatePolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_delete",
      description: `Delete the global policy configuration (DELETE ${POLICY_PATH}).`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policy_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deletePolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, policyId: parsed.policyId };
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
