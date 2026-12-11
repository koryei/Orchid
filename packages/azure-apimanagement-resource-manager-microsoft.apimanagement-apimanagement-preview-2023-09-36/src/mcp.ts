import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PolicyRestrictionContract } from "./client";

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

/** Semantic MCP server exposing every operation of the policy restrictions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-36";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions";
const ITEM_PATH = `${SERVICE_PATH}/{policyRestrictionId}`;

const idPart = z.string().min(1).max(256);

const serviceScopeFields = {
  subscriptionId: idPart.describe("Azure subscription identifier"),
  resourceGroupName: idPart.describe("Resource group containing the API Management service"),
  serviceName: idPart.describe("API Management service name"),
};

const scopeSchema = z.object(serviceScopeFields).strict();

const itemScopeSchema = z
  .object({ ...serviceScopeFields, policyRestrictionId: idPart.describe("Policy restriction resource id") })
  .strict();

const contractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        scope: z.string().optional(),
        requireBase: z.enum(["true", "false"]).optional(),
        apiSpecification: z.record(z.string(), z.unknown()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceScopeFields,
    policyRestrictionId: idPart,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    body: contractSchema.describe("Policy restriction contract to apply"),
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceScopeFields,
    policyRestrictionId: idPart,
    ifMatch: z.string().min(1).describe("ETag for optimistic concurrency (required for PATCH)"),
    body: contractSchema.describe("Policy restriction update contract"),
  })
  .strict();

const deleteSchema = z
  .object({ ...serviceScopeFields, policyRestrictionId: idPart, ifMatch: z.string().min(1).optional() })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((i) => i.message).join("; ")}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_restriction_list_by_service",
      description: "List all policy restrictions of an API Management service (GET .../policyRestrictions).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "PolicyRestriction_ListByService",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed) => client.policyRestrictionListByService(parsed)),
    },
    {
      name: "policy_restriction_get_entity_tag",
      description: "Read the ETag of one policy restriction (HEAD .../policyRestrictions/{policyRestrictionId}).",
      method: "HEAD",
      path: ITEM_PATH,
      operationId: "PolicyRestriction_GetEntityTag",
      inputSchema: itemScopeSchema,
      handler: (input) =>
        run(itemScopeSchema, input, async (parsed) => client.policyRestrictionGetEntityTag(parsed)),
    },
    {
      name: "policy_restriction_get",
      description: "Read one policy restriction (GET .../policyRestrictions/{policyRestrictionId}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "PolicyRestriction_Get",
      inputSchema: itemScopeSchema,
      handler: (input) => run(itemScopeSchema, input, async (parsed) => client.policyRestrictionGet(parsed)),
    },
    {
      name: "policy_restriction_create_or_update",
      description: "Create or replace a policy restriction (PUT .../policyRestrictions/{policyRestrictionId}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PolicyRestriction_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.policyRestrictionCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyRestrictionId: parsed.policyRestrictionId,
            },
            parsed.body as PolicyRestrictionContract,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "policy_restriction_update",
      description: "Partially update a policy restriction (PATCH .../policyRestrictions/{policyRestrictionId}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "PolicyRestriction_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.policyRestrictionUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyRestrictionId: parsed.policyRestrictionId,
            },
            parsed.body as PolicyRestrictionContract,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "policy_restriction_delete",
      description: "Delete a policy restriction (DELETE .../policyRestrictions/{policyRestrictionId}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PolicyRestriction_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.policyRestrictionDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              policyRestrictionId: parsed.policyRestrictionId,
            },
            { ifMatch: parsed.ifMatch }
          );
          return { deleted: parsed.policyRestrictionId };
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
