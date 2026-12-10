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

/** Semantic MCP server exposing every operation of the Azure API Management policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-33";
const SERVER_VERSION = "0.0.1";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  apiVersion: z.string().min(1).optional().describe("API version, defaults to 2022-04-01-preview"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const policySchema = z
  .object({
    ...scopeShape,
    policyId: z.string().min(1).describe("Policy identifier, for example `policy` for the global policy"),
    format: z
      .enum(["rawxml", "xml", "rawxml-link", "xml-link"])
      .optional()
      .describe("Export format of the policy document"),
  })
  .strict();

const policyWriteSchema = z
  .object({
    ...scopeShape,
    policyId: z.string().min(1).describe("Policy identifier"),
    ifMatch: z.string().min(1).optional().describe("ETag precondition, defaults to `*`"),
    body: z
      .object({
        properties: z
          .object({
            value: z.string().describe("Policy document contents"),
            format: z.string().optional().describe("Policy document format, e.g. `xml`"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Policy contract payload"),
  })
  .strict();

const policyDeleteSchema = z
  .object({
    ...scopeShape,
    policyId: z.string().min(1).describe("Policy identifier"),
    ifMatch: z.string().min(1).optional().describe("ETag precondition, defaults to `*`"),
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
        "List every global policy definition of an API Management service (GET /policies), optionally paged or filtered.",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.policyListByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Read the current ETag (entity state version) of a global policy definition (HEAD /policies/{policyId}).",
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed) => {
          const response = await client.policyGetEntityTag(parsed);
          return { etag: response.etag };
        }),
    },
    {
      name: "policy_get",
      description:
        "Get one global policy definition of an API Management service (GET /policies/{policyId}).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed) => client.policyGet(parsed)),
    },
    {
      name: "policy_create_or_update",
      description:
        "Create or replace the global policy document of an API Management service (PUT /policies/{policyId}).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: policyWriteSchema,
      handler: (input) =>
        run(policyWriteSchema, input, async (parsed): Promise<PolicyContract> =>
          client.policyCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "policy_delete",
      description: "Delete the global policy configuration of an API Management service (DELETE /policies/{policyId}).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policy_Delete",
      inputSchema: policyDeleteSchema,
      handler: (input) =>
        run(policyDeleteSchema, input, async (parsed) => {
          await client.policyDelete(parsed);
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
