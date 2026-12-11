import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the API Management policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-39";
const SERVER_VERSION = "2023-03-01-preview";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_ID_PATH = `${POLICY_PATH}/{policyId}`;

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), z.unknown());

const serviceShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const serviceSchema = z.object(serviceShape).strict();

const policyIdSchema = z
  .object({
    ...serviceShape,
    policyId: z
      .string()
      .min(1)
      .describe("Policy identifier, e.g. 'policy' for the global policy or 'operation'"),
  })
  .strict();

const policyGetSchema = policyIdSchema
  .extend({
    format: z
      .enum(["rawxml", "rawxml-link", "xml", "xml-link"])
      .optional()
      .describe("Export format of the policy definition"),
  })
  .strict();

const policyBodySchema = jsonObjectSchema.describe("Policy contract payload");

const policyCreateOrUpdateSchema = policyIdSchema
  .extend({
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the current policy; omit to create a new one"),
    body: policyBodySchema,
  })
  .strict();

const policyDeleteSchema = policyIdSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the policy that must match for the delete"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
        "Lists all the global policy definitions of the API Management service (GET .../policies).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed) =>
          client.policiesListByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
          })
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of a global policy definition (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: POLICY_ID_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: policyIdSchema,
      handler: (input) =>
        run(policyIdSchema, input, async (parsed) =>
          client.policyGetEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
          })
        ),
    },
    {
      name: "policy_get",
      description:
        "Gets the global policy definition of the API Management service (GET .../policies/{policyId}).",
      method: "GET",
      path: POLICY_ID_PATH,
      operationId: "Policy_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed) =>
          client.policyGet({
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
        "Creates or updates the global policy configuration of the service (PUT .../policies/{policyId}).",
      method: "PUT",
      path: POLICY_ID_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: policyCreateOrUpdateSchema,
      handler: (input) =>
        run(policyCreateOrUpdateSchema, input, async (parsed) =>
          client.policyCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as PolicyContract,
          })
        ),
    },
    {
      name: "policy_delete",
      description:
        "Deletes the global policy configuration of the service (DELETE .../policies/{policyId}).",
      method: "DELETE",
      path: POLICY_ID_PATH,
      operationId: "Policy_Delete",
      inputSchema: policyDeleteSchema,
      handler: (input) =>
        run(policyDeleteSchema, input, async (parsed) => {
          await client.policyDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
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
