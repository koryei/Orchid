import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  POLICY_PATH_TEMPLATE,
  POLICIES_PATH_TEMPLATE,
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

/** Semantic MCP server exposing every operation of the global policy service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-29";
const SERVER_VERSION = "0.0.1";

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

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const policyIdSchema = z
  .literal("policy")
  .describe("The identifier of the global policy, which is always 'policy'");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity used for optimistic concurrency control");

const formatSchema = z
  .enum(["xml", "xml-link", "rawxml", "rawxml-link"])
  .optional()
  .describe("Export format of the policy document");

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        format: z.enum(["xml", "xml-link", "rawxml", "rawxml-link"]).optional(),
        value: z.string().min(1).describe("The policy document contents"),
      })
      .strict()
      .describe("Policy contract properties"),
  })
  .strict()
  .describe("The policy contents to apply");

const serviceSchema = z.object(serviceFields).strict();

const policySchema = z.object({ ...serviceFields, policyId: policyIdSchema }).strict();

const policyGetSchema = z
  .object({ ...serviceFields, policyId: policyIdSchema, format: formatSchema })
  .strict();

const policyWriteSchema = z
  .object({ ...serviceFields, policyId: policyIdSchema, ifMatch: ifMatchSchema.optional(), body: policyBodySchema })
  .strict();

const policyDeleteSchema = z
  .object({ ...serviceFields, policyId: policyIdSchema, ifMatch: ifMatchSchema })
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
      name: "policies_list_by_service",
      description:
        "Lists all the Global Policy definitions of the Api Management service from GET .../service/{serviceName}/policies.",
      method: "GET",
      path: POLICIES_PATH_TEMPLATE,
      operationId: "Policy_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.policiesListByService(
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
      name: "policies_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Global policy definition via HEAD .../policies/{policyId}.",
      method: "HEAD",
      path: POLICY_PATH_TEMPLATE,
      operationId: "Policy_GetEntityTag",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<EntityTagResult> =>
          client.policiesGetEntityTag(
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
      name: "policies_get",
      description:
        "Get the Global policy definition of the Api Management service from GET .../policies/{policyId}.",
      method: "GET",
      path: POLICY_PATH_TEMPLATE,
      operationId: "Policy_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policiesGet(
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
      name: "policies_create_or_update",
      description:
        "Creates or updates the global policy configuration of the Api Management service via PUT .../policies/{policyId}.",
      method: "PUT",
      path: POLICY_PATH_TEMPLATE,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: policyWriteSchema,
      handler: (input) =>
        run(policyWriteSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policiesCreateOrUpdate(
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
    {
      name: "policies_delete",
      description:
        "Deletes the global policy configuration of the Api Management Service via DELETE .../policies/{policyId}.",
      method: "DELETE",
      path: POLICY_PATH_TEMPLATE,
      operationId: "Policy_Delete",
      inputSchema: policyDeleteSchema,
      handler: (input) =>
        run(policyDeleteSchema, input, async (parsed): Promise<void> =>
          client.policiesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyId: parsed.policyId,
              ifMatch: parsed.ifMatch,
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
