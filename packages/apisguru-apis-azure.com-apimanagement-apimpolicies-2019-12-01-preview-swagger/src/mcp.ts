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

/** Semantic MCP server exposing every operation of the Global Policies provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimpolicies-2019-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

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

const policyIdSchema = z.literal("policy").describe("The identifier of the Policy");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-12-01-preview)");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  policyId: policyIdSchema,
  apiVersion: apiVersionSchema,
};

const policyPropertiesSchema = z
  .object({
    format: z
      .enum(["xml", "xml-link", "rawxml", "rawxml-link"])
      .optional()
      .describe("Format of the policyContent (defaults to xml)"),
    value: z.string().describe("Contents of the Policy as defined by the format"),
  })
  .describe("Policy contract Properties");

const policyContentSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: policyPropertiesSchema.optional(),
  })
  .describe("Policy Contract details");

const listByServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the Entity, or * for unconditional update"),
  })
  .strict();

const getSchema = z
  .object({
    ...scopeShape,
    format: z
      .enum(["xml", "rawxml"])
      .optional()
      .describe("Policy Export Format (defaults to xml)"),
  })
  .strict();

const getEntityTagSchema = z
  .object({
    ...scopeShape,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the Entity. Not required when creating an entity"),
    body: policyContentSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

type Scope = z.infer<typeof getEntityTagSchema>;

function toScope(parsed: Scope) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    policyId: parsed.policyId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_list_by_service",
      description:
        "Lists all the Global Policy definitions of the Api Management service (GET .../policies).",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.policyListByService(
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
        "Deletes the global policy configuration of the Api Management Service (DELETE .../policies/{policyId}).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policy_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.policyDelete({ ...toScope(parsed), ifMatch: parsed.ifMatch }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_get",
      description:
        "Get the Global policy definition of the Api Management service (GET .../policies/{policyId}).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyGet({ ...toScope(parsed), format: parsed.format }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Global policy definition (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.policyGetEntityTag(toScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_create_or_update",
      description:
        "Creates or updates the global policy configuration of the Api Management service (PUT .../policies/{policyId}).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyCreateOrUpdate(
            { ...toScope(parsed), ifMatch: parsed.ifMatch, body: parsed.body },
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
