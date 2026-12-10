import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityState,
  type PolicyCollection,
  type PolicyContract,
  type PolicyContractProperties,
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

/** Semantic MCP server exposing every operation of the Policy provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-22";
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

const policyIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?/\\]+$/)
  .describe("The identifier of the Policy");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, or * for unconditional update");

const exportFormatSchema = z
  .enum(["xml", "rawxml"])
  .optional()
  .describe("Format of the policy export");

const scopeParamsSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const policyPropertiesSchema = z
  .object({
    value: z.string().describe("The value of the policy as a string"),
    format: z.string().optional().describe("The policy format: xml, xml-link, rawxml or rawxml-link"),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: policyPropertiesSchema.optional(),
  })
  .strict()
  .describe("The policy contents to apply");

const listByServiceSchema = z
  .object({
    ...scopeParamsSchema,
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyIdSchemaObject = z
  .object({
    ...scopeParamsSchema,
    policyId: policyIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyGetSchema = z
  .object({
    ...scopeParamsSchema,
    policyId: policyIdSchema,
    format: exportFormatSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyWithIfMatchSchema = z
  .object({
    ...scopeParamsSchema,
    policyId: policyIdSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyWithBodySchema = z
  .object({
    ...scopeParamsSchema,
    policyId: policyIdSchema,
    ifMatch: ifMatchSchema,
    body: policyBodySchema,
    apiVersion: apiVersionSchema,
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

interface ScopeInput {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

function scopeParams(parsed: ScopeInput): ScopeInput {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function policyParams(parsed: ScopeInput & { policyId: string }): ScopeInput & { policyId: string } {
  return { ...scopeParams(parsed), policyId: parsed.policyId };
}

function toBody(parsed: { body: z.infer<typeof policyBodySchema> }): PolicyContract {
  const properties: PolicyContractProperties | undefined =
    parsed.body.properties === undefined
      ? undefined
      : parsed.body.properties.format === undefined
        ? { value: parsed.body.properties.value }
        : { value: parsed.body.properties.value, format: parsed.body.properties.format };
  return {
    ...(parsed.body.id === undefined ? {} : { id: parsed.body.id }),
    ...(parsed.body.name === undefined ? {} : { name: parsed.body.name }),
    ...(parsed.body.type === undefined ? {} : { type: parsed.body.type }),
    ...(properties === undefined ? {} : { properties }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_list_by_service",
      description: "Lists all the Global Policy definitions of the API Management service (GET .../policies).",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.policyListByService(
            { ...scopeParams(parsed), top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_get_entity_tag",
      description: "Gets the entity state (ETag) version of the Global policy definition (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: policyIdSchemaObject,
      handler: (input) =>
        run(policyIdSchemaObject, input, async (parsed): Promise<EntityState> =>
          client.policyGetEntityTag(policyParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_get",
      description: "Gets the Global policy definition of the API Management service (GET .../policies/{policyId}).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyGet({ ...policyParams(parsed), format: parsed.format }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_create_or_update",
      description: "Creates or updates the global policy configuration of the service (PUT .../policies/{policyId}).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        run(policyWithBodySchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyCreateOrUpdate(
            { ...policyParams(parsed), ifMatch: parsed.ifMatch, body: toBody(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_delete",
      description: "Deletes the global policy configuration of the API Management service (DELETE .../policies/{policyId}).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policy_Delete",
      inputSchema: policyWithIfMatchSchema,
      handler: (input) =>
        run(policyWithIfMatchSchema, input, async (parsed): Promise<void> =>
          client.policyDelete({ ...policyParams(parsed), ifMatch: parsed.ifMatch }, { apiVersion: parsed.apiVersion })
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
