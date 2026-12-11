import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type PolicyRestrictionCollection,
  type PolicyRestrictionContract,
  type PolicyRestrictionUpdateContract,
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

/** Semantic MCP server exposing every operation of the service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-28";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const RESTRICTIONS_PATH = `${SERVICE_BASE}/policyRestrictions`;
const RESTRICTION_PATH = `${RESTRICTIONS_PATH}/{policyRestrictionId}`;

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

const policyRestrictionIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Policy restriction identifier, unique in the API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const propertiesSchema = z
  .object({
    scope: z.string().optional(),
    restrictionRequiresApiApproval: z.boolean().optional(),
    requireBase: z.enum(["true", "false"]).optional(),
  })
  .strict()
  .describe("Properties of the policy restriction");

const contractSchema = z
  .object({
    properties: propertiesSchema.optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const updateContractSchema = z
  .object({
    properties: propertiesSchema.optional(),
  })
  .strict();

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const restrictionFields = { ...serviceFields, policyRestrictionId: policyRestrictionIdSchema };

const serviceSchema = z.object(serviceFields).strict();
const restrictionSchema = z.object(restrictionFields).strict();
const restrictionDeleteSchema = z.object({ ...restrictionFields, ifMatch: ifMatchSchema }).strict();
const restrictionCreateSchema = z
  .object({ ...restrictionFields, ifMatch: ifMatchSchema.optional(), body: contractSchema })
  .strict();
const restrictionUpdateSchema = z
  .object({ ...restrictionFields, ifMatch: ifMatchSchema, body: updateContractSchema })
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function serviceArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function restrictionArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  policyRestrictionId: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  policyRestrictionId: string;
} {
  return { ...serviceArgs(parsed), policyRestrictionId: parsed.policyRestrictionId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_restriction_list_by_service",
      description:
        "Gets all policy restrictions of the API Management service: GET .../service/{serviceName}/policyRestrictions.",
      method: "GET",
      path: RESTRICTIONS_PATH,
      operationId: "PolicyRestriction_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PolicyRestrictionCollection> =>
          client.policyRestrictionListByService(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_restriction_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of a policy restriction: HEAD .../policyRestrictions/{policyRestrictionId}.",
      method: "HEAD",
      path: RESTRICTION_PATH,
      operationId: "PolicyRestriction_GetEntityTag",
      inputSchema: restrictionSchema,
      handler: (input) =>
        run(restrictionSchema, input, async (parsed): Promise<Record<string, string>> => {
          const headers = await client.policyRestrictionGetEntityTag(restrictionArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          const etag = headers.get("ETag") ?? headers.get("etag") ?? "";
          return { eTag: etag };
        }),
    },
    {
      name: "policy_restriction_get",
      description: "Gets one policy restriction of the API Management service: GET .../policyRestrictions/{id}.",
      method: "GET",
      path: RESTRICTION_PATH,
      operationId: "PolicyRestriction_Get",
      inputSchema: restrictionSchema,
      handler: (input) =>
        run(restrictionSchema, input, async (parsed): Promise<PolicyRestrictionContract> =>
          client.policyRestrictionGet(restrictionArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_restriction_create_or_update",
      description:
        "Creates or updates the policy restriction configuration of the service: PUT .../policyRestrictions/{id}.",
      method: "PUT",
      path: RESTRICTION_PATH,
      operationId: "PolicyRestriction_CreateOrUpdate",
      inputSchema: restrictionCreateSchema,
      handler: (input) =>
        run(restrictionCreateSchema, input, async (parsed): Promise<PolicyRestrictionContract> =>
          client.policyRestrictionCreateOrUpdate(
            restrictionArgs(parsed),
            parsed.body as PolicyRestrictionContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_restriction_update",
      description: "Updates the policy restriction configuration of the service: PATCH .../policyRestrictions/{id}.",
      method: "PATCH",
      path: RESTRICTION_PATH,
      operationId: "PolicyRestriction_Update",
      inputSchema: restrictionUpdateSchema,
      handler: (input) =>
        run(restrictionUpdateSchema, input, async (parsed): Promise<PolicyRestrictionContract> =>
          client.policyRestrictionUpdate(
            restrictionArgs(parsed),
            parsed.body as PolicyRestrictionUpdateContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_restriction_delete",
      description:
        "Deletes the policy restriction configuration of the API Management service: DELETE .../policyRestrictions/{id}.",
      method: "DELETE",
      path: RESTRICTION_PATH,
      operationId: "PolicyRestriction_Delete",
      inputSchema: restrictionDeleteSchema,
      handler: (input) =>
        run(restrictionDeleteSchema, input, async (parsed): Promise<string> => {
          await client.policyRestrictionDelete(restrictionArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "Policy restriction deleted";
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
