import { z } from "zod";
import {
  ApiError,
  CenitClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type ResourceName,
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

/** Semantic MCP server exposing every operation of the Cenit IO API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cenit.io-v1-swagger";
const SERVER_VERSION = "0.0.1";

const namespaceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    slug: z.string().optional(),
  })
  .strict();

const keyValueSchema = z
  .object({
    key: z.string().optional(),
    value: z.string().optional(),
  })
  .strict();

const connectionSchema = z
  .object({
    headers: z.array(keyValueSchema).optional(),
    id: z.string().optional(),
    key: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    parameters: z.array(keyValueSchema).optional(),
    token: z.string().optional(),
    url: z.string().optional(),
  })
  .strict();

const webhookSchema = z
  .object({
    headers: z.array(keyValueSchema).optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    parameters: z.array(keyValueSchema).optional(),
    path: z.string().optional(),
  })
  .strict();

const connectionRoleSchema = z
  .object({
    connection: z.array(connectionSchema).optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    webhook: z.array(webhookSchema).optional(),
  })
  .strict();

const dataTypeSchema = z
  .object({
    id: z.string().optional(),
    model_schema: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    show_navigation_link: z.string().optional(),
    slug: z.string().optional(),
    title: z.string().optional(),
    type: z.record(z.unknown()).optional(),
  })
  .strict();

const translatorSchema = z
  .object({
    custom_data_type: dataTypeSchema.optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    source_data_type: dataTypeSchema.optional(),
    style: z.enum(["Ruby", "Liquid", "xslt"]).optional(),
    target_data_type: dataTypeSchema.optional(),
    transformation: z.string().optional(),
    type: z.enum(["Import", "Export", "Convert", "Update"]).optional(),
  })
  .strict();

const flowSchema = z
  .object({
    active: z.boolean().optional(),
    connection_role: connectionRoleSchema.optional(),
    custom_data_type: dataTypeSchema.optional(),
    event: z.record(z.unknown()).optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    notify_request: z.boolean().optional(),
    notify_response: z.boolean().optional(),
    response_translator: translatorSchema.optional(),
    translator: translatorSchema.optional(),
    webhook: webhookSchema.optional(),
  })
  .strict();

const observerSchema = z
  .object({
    data_type: dataTypeSchema.optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
    triggers: z.string().optional(),
    type: z.record(z.unknown()).optional(),
  })
  .strict();

const schedulerSchema = z
  .object({
    activated: z.boolean().optional(),
    expression: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    namespace: namespaceSchema.optional(),
  })
  .strict();

const schemaModelSchema = z
  .object({
    id: z.string().optional(),
    namespace: namespaceSchema.optional(),
    schema: z.string().optional(),
    uri: z.string().optional(),
  })
  .strict();

const listSchema = z
  .object({
    limit: z.number().int().min(1).max(1000).optional().describe("Maximum records to return"),
    skip: z.number().int().min(0).optional().describe("Records to skip for pagination"),
  })
  .strict();

const idSchema = z
  .object({
    id: z.string().min(1).describe("Unique resource identifier"),
  })
  .strict();

function bodySchema<Model extends z.ZodTypeAny>(model: Model): z.ZodObject<{ body: Model }> {
  return z.object({ body: model }).strict();
}

/** Static description of one Cenit IO resource collection. */
interface ResourceDescriptor {
  readonly name: ResourceName;
  readonly collection: string;
  readonly title: string;
  readonly summary: string;
  readonly model: z.ZodTypeAny;
}

const RESOURCES: readonly ResourceDescriptor[] = [
  {
    name: "connection",
    collection: "/setup/connection",
    title: "connection",
    summary: "Endpoint definition holding the base URL, credentials and headers",
    model: connectionSchema,
  },
  {
    name: "connection_role",
    collection: "/setup/connection_role",
    title: "connection role",
    summary: "Group of webhooks applicable to several connections",
    model: connectionRoleSchema,
  },
  {
    name: "data_type",
    collection: "/setup/data_type/",
    title: "data type",
    summary: "JSON-Schema backed data type",
    model: dataTypeSchema,
  },
  {
    name: "flow",
    collection: "/setup/flow/",
    title: "flow",
    summary: "Data processing pipeline combining triggers, translators and webhooks",
    model: flowSchema,
  },
  {
    name: "namespace",
    collection: "/setup/namespace/",
    title: "namespace",
    summary: "Naming space shared across tenants",
    model: namespaceSchema,
  },
  {
    name: "observer",
    collection: "/setup/observer/",
    title: "observer",
    summary: "Data event observer reacting to object changes",
    model: observerSchema,
  },
  {
    name: "scheduler",
    collection: "/setup/scheduler/",
    title: "scheduler",
    summary: "Recurrent or one-shot event scheduler",
    model: schedulerSchema,
  },
  {
    name: "schema",
    collection: "/setup/schema/",
    title: "schema",
    summary: "Named JSON schema referenced by data types and translators",
    model: schemaModelSchema,
  },
  {
    name: "translator",
    collection: "/setup/translator/",
    title: "translator",
    summary: "Data manipulation logic for import, export, convert and update",
    model: translatorSchema,
  },
  {
    name: "webhook",
    collection: "/setup/webhook/",
    title: "webhook",
    summary: "HTTP method, path, headers and parameters for an outbound call",
    model: webhookSchema,
  },
];

function itemPath(collection: string): string {
  const base = collection.endsWith("/") ? collection.slice(0, -1) : collection;
  return `${base}/{id}`;
}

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

function buildTools(client: CenitClient): McpTool[] {
  const tools: McpTool[] = [];
  for (const descriptor of RESOURCES) {
    const resource = client.resource(descriptor.name);
    const collectionPath = descriptor.collection;
    const singlePath = itemPath(descriptor.collection);
    const createSchema = bodySchema(descriptor.model);

    tools.push({
      name: `list_${descriptor.name}`,
      description: `Returns a list of ${descriptor.title} records (GET ${collectionPath}). ${descriptor.summary}.`,
      method: "GET",
      path: collectionPath,
      operationId: `list_${descriptor.name}`,
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          resource.list({ query: { limit: parsed.limit, skip: parsed.skip } })
        ),
    });

    tools.push({
      name: `create_${descriptor.name}`,
      description: `Creates or updates a ${descriptor.title} (POST ${collectionPath}). ${descriptor.summary}.`,
      method: "POST",
      path: collectionPath,
      operationId: `create_${descriptor.name}`,
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) => resource.create(parsed.body, {})),
    });

    tools.push({
      name: `get_${descriptor.name}`,
      description: `Retrieves an existing ${descriptor.title} by id (GET ${singlePath}).`,
      method: "GET",
      path: singlePath,
      operationId: `get_${descriptor.name}`,
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => resource.get(parsed.id, {})),
    });

    tools.push({
      name: `delete_${descriptor.name}`,
      description: `Permanently deletes a ${descriptor.title} by id (DELETE ${singlePath}).`,
      method: "DELETE",
      path: singlePath,
      operationId: `delete_${descriptor.name}`,
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed) => {
          await resource.remove(parsed.id, {});
          return { deleted: parsed.id };
        }),
    });
  }
  return tools;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CenitClient): readonly McpTool[] {
  return buildTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CenitClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = buildTools(new CenitClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CenitClient());

/** Endpoint manifest re-exported for MCP consumers. */
export const MCP_ENDPOINT_COUNT: number = SDK_ENDPOINTS.length;

export type { ClientOptions };
