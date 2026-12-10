import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

/** Semantic MCP server exposing every operation of the Global Policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimpolicies-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const serviceShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request."),
};

const policyIdShape = {
  policyId: z
    .literal("policy")
    .optional()
    .describe("The identifier of the Policy; the Global Policy is always named `policy`."),
};

const listPoliciesSchema = z.object({ ...serviceShape }).strict();

const getPolicySchema = z
  .object({
    ...serviceShape,
    ...policyIdShape,
    format: z
      .enum(["xml", "rawxml"])
      .optional()
      .describe("Policy Export Format; defaults to `xml`."),
  })
  .strict();

const entityTagSchema = z
  .object({
    ...serviceShape,
    ...policyIdShape,
  })
  .strict();

const deletePolicySchema = z
  .object({
    ...serviceShape,
    ...policyIdShape,
    ifMatch: z
      .string()
      .min(1)
      .describe(
        "ETag of the Entity; must match the current entity state or be `*` for an unconditional update."
      ),
  })
  .strict();

const policyContractSchema: z.ZodType<PolicyContract> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type for API Management resource."),
    properties: z
      .object({
        format: z
          .enum(["xml", "xml-link", "rawxml", "rawxml-link"])
          .optional()
          .describe("Format of the policyContent; defaults to `xml`."),
        value: z.string().describe("Contents of the Policy as defined by the format."),
      })
      .strict()
      .describe("Policy contract properties."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceShape,
    ...policyIdShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the Entity; not required when creating, required when updating."),
    body: policyContractSchema.describe("The policy contents to apply."),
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_list_by_service",
      description:
        "Lists all the Global Policy definitions of an Azure API Management service instance.",
      ...endpoint("Policy_ListByService"),
      operationId: "Policy_ListByService",
      inputSchema: listPoliciesSchema,
      handler: (input) =>
        run(listPoliciesSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.listPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_delete",
      description:
        "Deletes the global policy configuration of an Azure API Management service instance.",
      ...endpoint("Policy_Delete"),
      operationId: "Policy_Delete",
      inputSchema: deletePolicySchema,
      handler: (input) =>
        run(deletePolicySchema, input, async (parsed) => {
          await client.deletePolicy(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "policy_get",
      description:
        "Gets the Global policy definition of an Azure API Management service instance, optionally in a given export format.",
      ...endpoint("Policy_Get"),
      operationId: "Policy_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed) =>
          client.getPolicy(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
              format: parsed.format,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the Global policy definition in an Azure API Management service instance.",
      ...endpoint("Policy_GetEntityTag"),
      operationId: "Policy_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed) =>
          client.getPolicyEntityTag(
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
      description:
        "Creates or updates the global policy configuration of an Azure API Management service instance.",
      ...endpoint("Policy_CreateOrUpdate"),
      operationId: "Policy_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdatePolicy(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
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

export type { ClientOptions, PolicyCollection, PolicyContract };
