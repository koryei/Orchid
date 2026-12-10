import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetCollection,
  type ApiVersionSetContract,
  type ApiVersionSetUpdateParameters,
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

/** Semantic MCP server exposing every operation of the ApiVersionSet service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-43";
const SERVER_VERSION = "0.1.0";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SETS_PATH = `${SERVICE_BASE}/apiVersionSets`;
const VERSION_SET_PATH = `${VERSION_SETS_PATH}/{versionSetId}`;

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
  .describe("The name of the resource group. The name is case insensitive");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const versionSetIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Api Version Set identifier, unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const versionSetFields = { ...serviceFields, versionSetId: versionSetIdSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();
const versionSetSchema = z.object(versionSetFields).strict();
const versionSetDeleteSchema = z.object({ ...versionSetFields, ifMatch: ifMatchSchema }).strict();

const versioningSchemeSchema = z
  .enum(["Segment", "Query", "Header"])
  .describe("Versioning scheme: Segment, Query or Header");

const versionSetDetailsFields = {
  description: z.string().max(1000).optional().describe("Description of the Api Version Set"),
  versionHeaderName: z.string().max(100).optional().describe("Header name when versioningScheme is Header"),
  versionQueryName: z.string().max(100).optional().describe("Query name when versioningScheme is Query"),
};

const versionSetContractSchema = z
  .object({
    ...versionSetDetailsFields,
    displayName: z.string().min(1).max(300).describe("Name of the Api Version Set"),
    versioningScheme: versioningSchemeSchema,
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const versionSetUpdateSchema = z
  .object({
    ...versionSetDetailsFields,
    displayName: z.string().min(1).max(300).optional().describe("Name of the Api Version Set"),
    versioningScheme: versioningSchemeSchema.optional(),
  })
  .strict();

const versionSetPutSchema = z
  .object({
    ...versionSetFields,
    ifMatch: ifMatchSchema.optional(),
    body: versionSetContractSchema,
  })
  .strict();

const versionSetPatchSchema = z
  .object({
    ...versionSetFields,
    ifMatch: ifMatchSchema,
    body: versionSetUpdateSchema,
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

function versionSetArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  versionSetId: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; versionSetId: string } {
  return { ...serviceArgs(parsed), versionSetId: parsed.versionSetId };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_version_set_list_by_service",
      description:
        "Lists a collection of API Version Sets in the specified service instance: GET .../service/{serviceName}/apiVersionSets, with optional OData $filter, $top and $skip.",
      method: "GET",
      path: VERSION_SETS_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<ApiVersionSetCollection> =>
          client.apiVersionSetListByService(serviceArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "api_version_set_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Api Version Set: HEAD .../apiVersionSets/{versionSetId}. Returns the ETag header value.",
      method: "HEAD",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: versionSetSchema,
      handler: (input) =>
        run(versionSetSchema, input, async (parsed): Promise<string> => {
          const etag = await client.apiVersionSetGetEntityTag(versionSetArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return etag ?? "";
        }),
    },
    {
      name: "api_version_set_get",
      description:
        "Gets the details of the Api Version Set specified by its identifier: GET .../apiVersionSets/{versionSetId}.",
      method: "GET",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: versionSetSchema,
      handler: (input) =>
        run(versionSetSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.apiVersionSetGet(versionSetArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_version_set_create_or_update",
      description:
        "Creates or updates an Api Version Set: PUT .../apiVersionSets/{versionSetId}. Optional If-Match header for conditional updates.",
      method: "PUT",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: versionSetPutSchema,
      handler: (input) =>
        run(versionSetPutSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.apiVersionSetCreateOrUpdate(
            versionSetArgs(parsed),
            parsed.body as ApiVersionSetContract,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_version_set_update",
      description:
        "Updates the details of the Api Version Set: PATCH .../apiVersionSets/{versionSetId}. Requires If-Match.",
      method: "PATCH",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: versionSetPatchSchema,
      handler: (input) =>
        run(versionSetPatchSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.apiVersionSetUpdate(
            versionSetArgs(parsed),
            parsed.body as ApiVersionSetUpdateParameters,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_version_set_delete",
      description:
        "Deletes a specific Api Version Set: DELETE .../apiVersionSets/{versionSetId}. Requires If-Match.",
      method: "DELETE",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Delete",
      inputSchema: versionSetDeleteSchema,
      handler: (input) =>
        run(versionSetDeleteSchema, input, async (parsed): Promise<string> => {
          await client.apiVersionSetDelete(versionSetArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "Api Version Set deleted";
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
