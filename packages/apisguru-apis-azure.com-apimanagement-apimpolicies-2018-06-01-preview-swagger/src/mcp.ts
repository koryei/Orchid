import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type PolicyContract,
  type PolicyList,
  type PolicyWriteResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimpolicies-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_PATH}/{policyId}`;

const serviceFields = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request"),
};

const policyContentFormatSchema = z
  .enum(["xml", "xml-link", "rawxml", "rawxml-link"])
  .describe("Format of the policy content");

const policyContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: z
      .object({
        policyContent: z.string().describe("Json escaped Xml Encoded contents of the Policy"),
        contentFormat: policyContentFormatSchema.optional(),
      })
      .strict()
      .describe("Policy contract properties"),
  })
  .strict()
  .describe("Policy Contract details");

const listSchema = z.object(serviceFields).strict();

const getSchema = z
  .object({
    ...serviceFields,
    policyId: z.string().min(1).describe("The identifier of the policy, e.g. policy"),
  })
  .strict();

const headSchema = getSchema;

const putSchema = z
  .object({
    ...serviceFields,
    policyId: z.string().min(1).describe("The identifier of the policy, e.g. policy"),
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; required when updating an existing entity"),
    body: policyContractSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceFields,
    policyId: z.string().min(1).describe("The identifier of the policy, e.g. policy"),
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for unconditional delete"),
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
        "Lists all the Global Policy definitions of the Api Management service (GET .../policies).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Policy_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PolicyList> =>
          client.policyListByService({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
          })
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
        run(getSchema, input, async (parsed): Promise<PolicyWriteResult> =>
          client.policyGet({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the Global policy definition (HEAD .../policies/{policyId}).",
      method: "HEAD",
      path: POLICY_PATH,
      operationId: "Policy_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.policyGetEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_create_or_update",
      description:
        "Creates or updates the global policy configuration of the Api Management service (PUT .../policies/{policyId}).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<PolicyWriteResult> =>
          client.policyCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as PolicyContract,
            apiVersion: parsed.apiVersion,
          })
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
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.policyDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            policyId: parsed.policyId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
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
