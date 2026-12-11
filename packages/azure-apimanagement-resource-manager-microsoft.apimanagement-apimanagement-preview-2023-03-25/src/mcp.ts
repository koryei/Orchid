import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type EntityTagResult,
  type PolicyFragmentCollection,
  type PolicyFragmentContract,
  type ResourceCollection,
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

/** Semantic MCP server exposing every operation of the Policy Fragments provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-25";
const SERVER_VERSION = "0.0.1";

const FRAGMENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";
const FRAGMENT_PATH = `${FRAGMENTS_PATH}/{id}`;
const REFERENCES_PATH = `${FRAGMENT_PATH}/listReferences`;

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

const idSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-._]*[a-zA-Z0-9])?$/)
  .describe("A resource identifier for the policy fragment");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-03-01-preview)");

const topSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Number of records to return");

const skipSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Number of records to skip");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const fragmentScopeShape = {
  ...scopeShape,
  id: idSchema,
  apiVersion: apiVersionSchema,
};

const fragmentPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Policy fragment description"),
    format: z
      .enum(["xml", "rawxml"])
      .optional()
      .describe("Format of the policy fragment content (defaults to xml)"),
    value: z.string().describe("Contents of the policy fragment"),
  })
  .describe("Policy fragment contract properties");

const fragmentContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: fragmentPropertiesSchema.optional(),
  })
  .describe("Policy fragment contract details");

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter query option"),
    orderby: z.string().optional().describe("OData order by query option"),
    top: topSchema,
    skip: skipSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    ...fragmentScopeShape,
    format: z
      .enum(["xml", "rawxml"])
      .optional()
      .describe("Policy fragment content format (defaults to xml)"),
  })
  .strict();

const getEntityTagSchema = z
  .object({
    ...fragmentScopeShape,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...fragmentScopeShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity. Not required when creating an entity"),
    body: fragmentContractSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...fragmentScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for unconditional update"),
  })
  .strict();

const listReferencesSchema = z
  .object({
    ...fragmentScopeShape,
    top: topSchema,
    skip: skipSchema,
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

type FragmentScope = z.infer<typeof getEntityTagSchema>;

function toScope(parsed: FragmentScope) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    id: parsed.id,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_fragment_list_by_service",
      description:
        "Gets all policy fragments of the Api Management service (GET .../policyFragments).",
      method: "GET",
      path: FRAGMENTS_PATH,
      operationId: "PolicyFragment_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<PolicyFragmentCollection> =>
          client.listPolicyFragments(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              orderby: parsed.orderby,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_fragment_get",
      description: "Gets a policy fragment (GET .../policyFragments/{id}).",
      method: "GET",
      path: FRAGMENT_PATH,
      operationId: "PolicyFragment_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PolicyFragmentContract> =>
          client.getPolicyFragment(
            { ...toScope(parsed), format: parsed.format },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_fragment_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of a policy fragment (HEAD .../policyFragments/{id}).",
      method: "HEAD",
      path: FRAGMENT_PATH,
      operationId: "PolicyFragment_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getPolicyFragmentEntityTag(toScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_fragment_create_or_update",
      description: "Creates or updates a policy fragment (PUT .../policyFragments/{id}).",
      method: "PUT",
      path: FRAGMENT_PATH,
      operationId: "PolicyFragment_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PolicyFragmentContract> =>
          client.createOrUpdatePolicyFragment(
            { ...toScope(parsed), ifMatch: parsed.ifMatch, body: parsed.body },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_fragment_delete",
      description: "Deletes a policy fragment (DELETE .../policyFragments/{id}).",
      method: "DELETE",
      path: FRAGMENT_PATH,
      operationId: "PolicyFragment_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.deletePolicyFragment(
            { ...toScope(parsed), ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_fragment_list_references",
      description:
        "Lists policy resources that reference the policy fragment (POST .../policyFragments/{id}/listReferences).",
      method: "POST",
      path: REFERENCES_PATH,
      operationId: "PolicyFragment_ListReferences",
      inputSchema: listReferencesSchema,
      handler: (input) =>
        run(listReferencesSchema, input, async (parsed): Promise<ResourceCollection> =>
          client.listPolicyFragmentReferences(
            { ...toScope(parsed), top: parsed.top, skip: parsed.skip },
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
