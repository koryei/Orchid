import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every policy fragment operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-24";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const POLICY_FRAGMENTS_PATH = `${SERVICE_BASE}/policyFragments`;
const POLICY_FRAGMENT_PATH = `${POLICY_FRAGMENTS_PATH}/{id}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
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
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identifier of the policy fragment, unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-09-01-preview)");

const filterSchema = z.string().optional().describe("OData filter expression");
const orderBySchema = z.string().optional().describe("OData order by query option");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const formatSchema = z
  .enum(["xml", "rawxml", "rawxml-link", "xml-link"])
  .optional()
  .describe("Format of the policy fragment content");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const fragmentFields = { ...serviceFields, id: idSchema };

const fragmentSchema = z.object(fragmentFields).strict();
const serviceListSchema = z
  .object({ ...serviceFields, filter: filterSchema, orderBy: orderBySchema, top: topSchema, skip: skipSchema })
  .strict();
const referenceListSchema = z.object({ ...fragmentFields, top: topSchema, skip: skipSchema }).strict();
const fragmentGetSchema = z.object({ ...fragmentFields, format: formatSchema }).strict();
const fragmentDeleteSchema = z.object({ ...fragmentFields, ifMatch: ifMatchSchema }).strict();

const fragmentPropertiesSchema = z
  .object({
    description: z.string().max(1000).optional(),
    format: z.enum(["xml", "rawxml", "rawxml-link", "xml-link"]).optional(),
    value: z.string().min(1),
  })
  .strict();

const fragmentContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: fragmentPropertiesSchema,
  })
  .strict();

const fragmentPutSchema = z
  .object({ ...fragmentFields, ifMatch: ifMatchSchema.optional(), body: fragmentContractSchema })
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

function fragmentArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  id: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; id: string } {
  return { ...serviceArgs(parsed), id: parsed.id };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_fragment_list_by_service",
      description:
        "Gets all policy fragments of the API Management service instance from GET .../policyFragments, with optional OData filter, orderby, top and skip.",
      method: "GET",
      path: POLICY_FRAGMENTS_PATH,
      operationId: "PolicyFragment_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<PolicyFragmentCollection> =>
          client.policyFragmentListByService(
            serviceArgs(parsed),
            { filter: parsed.filter, orderBy: parsed.orderBy, top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_fragment_get_entity_tag",
      description: "Gets the entity state (ETag) version of a policy fragment: HEAD .../policyFragments/{id}.",
      method: "HEAD",
      path: POLICY_FRAGMENT_PATH,
      operationId: "PolicyFragment_GetEntityTag",
      inputSchema: fragmentSchema,
      handler: (input) =>
        run(fragmentSchema, input, async (parsed): Promise<string> =>
          client.policyFragmentGetEntityTag(fragmentArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_fragment_get",
      description: "Gets a policy fragment: GET .../policyFragments/{id}.",
      method: "GET",
      path: POLICY_FRAGMENT_PATH,
      operationId: "PolicyFragment_Get",
      inputSchema: fragmentGetSchema,
      handler: (input) =>
        run(fragmentGetSchema, input, async (parsed): Promise<PolicyFragmentContract> =>
          client.policyFragmentGet(fragmentArgs(parsed), parsed.format, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_fragment_create_or_update",
      description: "Creates or updates a policy fragment: PUT .../policyFragments/{id}.",
      method: "PUT",
      path: POLICY_FRAGMENT_PATH,
      operationId: "PolicyFragment_CreateOrUpdate",
      inputSchema: fragmentPutSchema,
      handler: (input) =>
        run(fragmentPutSchema, input, async (parsed): Promise<PolicyFragmentContract> =>
          client.policyFragmentCreateOrUpdate(fragmentArgs(parsed), parsed.body, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_fragment_delete",
      description: "Deletes a policy fragment: DELETE .../policyFragments/{id}. Requires If-Match.",
      method: "DELETE",
      path: POLICY_FRAGMENT_PATH,
      operationId: "PolicyFragment_Delete",
      inputSchema: fragmentDeleteSchema,
      handler: (input) =>
        run(fragmentDeleteSchema, input, async (parsed): Promise<string> => {
          await client.policyFragmentDelete(fragmentArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: policy fragment deleted";
        }),
    },
    {
      name: "policy_fragment_list_references",
      description:
        "Lists policy resources that reference the policy fragment: POST .../policyFragments/{id}/listReferences.",
      method: "POST",
      path: `${POLICY_FRAGMENT_PATH}/listReferences`,
      operationId: "PolicyFragment_ListReferences",
      inputSchema: referenceListSchema,
      handler: (input) =>
        run(referenceListSchema, input, async (parsed): Promise<ResourceCollection> =>
          client.policyFragmentListReferences(
            fragmentArgs(parsed),
            { top: parsed.top, skip: parsed.skip },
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
