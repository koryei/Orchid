import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DocumentationCollection,
  type DocumentationContract,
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

/** Semantic MCP server exposing every operation of the Documentation resource. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-15";
const SERVER_VERSION = "2023-03-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";
const DOCUMENTATION_PATH = `${SERVICE_PATH}/{documentationId}`;

const serviceSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service instance name"),
  })
  .strict();

const documentationSchema = serviceSchema
  .extend({
    documentationId: z.string().min(1).describe("Documentation entity identifier"),
  })
  .strict();

const documentationPropertiesSchema = z
  .object({
    title: z.string().optional().describe("Documentation title"),
    content: z.string().optional().describe("Markdown documentation content"),
  })
  .strict();

const documentationContractSchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    name: z.string().optional(),
    properties: documentationPropertiesSchema.optional(),
  })
  .strict();

const listByServiceSchema = serviceSchema
  .extend({
    filter: z.string().optional().describe("OData filter, e.g. name eq 'docs'"),
    top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
    apiVersion: z.string().optional().describe("API version override"),
  })
  .strict();

const conditionalDocumentationSchema = documentationSchema
  .extend({
    ifMatch: z.string().optional().describe("Entity tag for optimistic concurrency (If-Match)"),
  })
  .strict();

const createOrUpdateSchema = conditionalDocumentationSchema
  .extend({ body: documentationContractSchema })
  .strict();

const updateSchema = conditionalDocumentationSchema
  .extend({ body: z.object({ properties: documentationPropertiesSchema.optional() }).strict() })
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
      name: "documentation_list_by_service",
      description: `Lists all Documentations of the API Management service instance (GET ${SERVICE_PATH}).`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Documentation_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<DocumentationCollection> =>
          client.listByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "documentation_get_entity_tag",
      description: `Gets the entity state (Etag) version of the Documentation by its identifier (HEAD ${DOCUMENTATION_PATH}).`,
      method: "HEAD",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_GetEntityTag",
      inputSchema: documentationSchema,
      handler: (input) =>
        run(documentationSchema, input, async (parsed): Promise<string | null> => {
          const etag = await client.getEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            documentationId: parsed.documentationId,
          });
          return etag ?? null;
        }),
    },
    {
      name: "documentation_get",
      description: `Gets the details of the Documentation specified by its identifier (GET ${DOCUMENTATION_PATH}).`,
      method: "GET",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_Get",
      inputSchema: documentationSchema,
      handler: (input) =>
        run(documentationSchema, input, async (parsed): Promise<DocumentationContract> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            documentationId: parsed.documentationId,
          })
        ),
    },
    {
      name: "documentation_create_or_update",
      description: `Creates a new Documentation or updates an existing one (PUT ${DOCUMENTATION_PATH}).`,
      method: "PUT",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DocumentationContract> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              documentationId: parsed.documentationId,
            },
            parsed.body,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "documentation_update",
      description: `Updates the details of the Documentation for an API specified by its identifier (PATCH ${DOCUMENTATION_PATH}).`,
      method: "PATCH",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DocumentationContract> =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              documentationId: parsed.documentationId,
            },
            parsed.body,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "documentation_delete",
      description: `Deletes the specified Documentation from an API (DELETE ${DOCUMENTATION_PATH}).`,
      method: "DELETE",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_Delete",
      inputSchema: conditionalDocumentationSchema,
      handler: (input) =>
        run(conditionalDocumentationSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              documentationId: parsed.documentationId,
            },
            { ifMatch: parsed.ifMatch }
          );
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
