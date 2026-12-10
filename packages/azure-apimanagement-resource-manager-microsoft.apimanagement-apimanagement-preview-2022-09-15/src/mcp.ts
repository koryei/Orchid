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

/** Semantic MCP server exposing every operation of the Documentation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-15";
const SERVER_VERSION = "0.0.1";

const DOCUMENTATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";
const DOCUMENTATION_PATH = `${DOCUMENTATIONS_PATH}/{documentationId}`;

const resourceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const documentationFields = {
  ...resourceFields,
  documentationId: z.string().min(1).describe("Documentation identifier"),
};

const documentationProperties = z
  .object({
    title: z.string().optional().describe("Documentation title"),
    content: z.string().optional().describe("Markdown documentation content"),
  })
  .strict();

const documentationContract = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    name: z.string().optional(),
    properties: documentationProperties.optional(),
  })
  .strict();

const listSchema = z.object(resourceFields).extend({
  filter: z.string().optional().describe("OData filter, e.g. name eq 'doc'"),
  top: z.number().int().positive().optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
});

const pathSchema = z.object(documentationFields);

const createSchema = z.object(documentationFields).extend({
  body: documentationContract.describe("Documentation create parameters"),
  ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
});

const updateSchema = z.object(documentationFields).extend({
  body: documentationProperties.describe("Documentation update parameters"),
  ifMatch: z.string().min(1).describe("ETag of the current entity"),
});

const deleteSchema = z.object(documentationFields).extend({
  ifMatch: z.string().min(1).describe("ETag of the current entity"),
});

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "list_documentations",
      description:
        "Lists all Documentations of the API Management service instance, with optional OData filter, top and skip paging.",
      method: "GET",
      path: DOCUMENTATIONS_PATH,
      operationId: "Documentation_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DocumentationCollection> =>
          client.listDocumentations({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "get_documentation_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Documentation by its identifier (HEAD request).",
      method: "HEAD",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_GetEntityTag",
      inputSchema: pathSchema,
      handler: (input) =>
        run(pathSchema, input, async (parsed): Promise<string> => {
          const etag = await client.getDocumentationEntityTag(parsed);
          return etag ?? "no-etag";
        }),
    },
    {
      name: "get_documentation",
      description: "Gets the details of the Documentation specified by its identifier.",
      method: "GET",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_Get",
      inputSchema: pathSchema,
      handler: (input) =>
        run(pathSchema, input, async (parsed): Promise<DocumentationContract> =>
          client.getDocumentation(parsed)
        ),
    },
    {
      name: "create_or_update_documentation",
      description: "Creates a new Documentation or updates an existing one.",
      method: "PUT",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DocumentationContract> =>
          client.createOrUpdateDocumentation(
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
      name: "update_documentation",
      description: "Updates the details of the Documentation for an API specified by its identifier.",
      method: "PATCH",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DocumentationContract> =>
          client.updateDocumentation(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              documentationId: parsed.documentationId,
            },
            { properties: parsed.body },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delete_documentation",
      description: "Deletes the specified Documentation from an API.",
      method: "DELETE",
      path: DOCUMENTATION_PATH,
      operationId: "Documentation_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.deleteDocumentation(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              documentationId: parsed.documentationId,
            },
            { ifMatch: parsed.ifMatch }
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

export type { ClientOptions };
