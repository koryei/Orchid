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

/** Semantic MCP server exposing every operation of the API Management Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-35";
const SERVER_VERSION = "2022-09-01-preview";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_PATH}/{policyId}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier (GUID).");
const resourceGroupName = z.string().min(1).describe("Resource group containing the service.");
const serviceName = z.string().min(1).describe("API Management service name.");
const policyId = z
  .string()
  .min(1)
  .describe("Policy identifier, typically `policy` for the global policy.");

const policyPropertiesSchema = z
  .object({
    value: z.string().describe("Policy document contents (XML)."),
    format: z.string().min(1).optional().describe("Policy format, e.g. `xml` or `rawxml`."),
  })
  .strict()
  .describe("Policy definition payload.");

const policyContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter: z.string().min(1).optional().describe("OData filter expression."),
    top: z.number().int().positive().optional().describe("Maximum items per page."),
    nextLink: z.string().url().optional().describe("Continuation link from a previous page."),
  })
  .strict();

const entityTagSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, policyId })
  .strict();

const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    policyId,
    format: z
      .enum(["rawxml", "rawxml-link", "xml", "xml-link"])
      .optional()
      .describe("Export format of the policy document."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    policyId,
    body: policyContractSchema,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency."),
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    policyId,
    ifMatch: z.string().min(1).describe("Required ETag of the policy to delete."),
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
      name: "list_policies",
      description:
        "List all global policy definitions of an API Management service (GET .../policies).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { filter: parsed.filter, top: parsed.top, nextLink: parsed.nextLink }
          )
        ),
    },
    {
      name: "get_policy_entity_tag",
      description:
        "Get the entity state (ETag) of the global policy definition (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) => run(entityTagSchema, input, async (parsed) => client.getPolicyEntityTag(parsed)),
    },
    {
      name: "get_policy",
      description: "Get the global policy definition of the service (GET .../policies/{policyId}).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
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
      name: "create_or_update_policy",
      description: "Create or update the global policy configuration (PUT .../policies/{policyId}).",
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
          })
        ),
    },
    {
      name: "delete_policy",
      description: "Delete the global policy configuration (DELETE .../policies/{policyId}).",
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
