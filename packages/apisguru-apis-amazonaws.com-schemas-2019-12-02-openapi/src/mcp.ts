/**
 * Semantic MCP server for the Amazon EventBridge Schema Registry API
 * (2019-12-02).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SchemasClient,
  type CreateDiscovererRequest,
  type CreateRegistryRequest,
  type CreateSchemaRequest,
  type GetDiscoveredSchemaRequest,
  type JsonObject,
  type PutResourcePolicyRequest,
  type TagResourceRequest,
  type UpdateDiscovererRequest,
  type UpdateRegistryRequest,
  type UpdateSchemaRequest,
} from "./client";

const registryNameSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The name of the registry.");

const schemaNameSchema = z.string().min(1).max(2048).describe("The name of the schema.");

const schemaVersionSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("The version number of the schema.");

const discovererIdSchema = z.string().min(1).max(2048).describe("The ID of the discoverer.");

const languageSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("The language of the code binding, e.g. Python36 or Java8.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ARN of the resource.");

const tagsSchema = z
  .record(z.string())
  .describe("Key-value pairs associated with a resource.");

const schemaTypeSchema = z
  .enum(["OpenApi3", "JSONSchemaDraft4"])
  .describe("The type of schema definition.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Pagination token; empty requests the first page.");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of items to return in one page.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SchemasClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SchemasClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SchemasClient) => Promise<unknown>;
}

let sharedClient: SchemasClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SchemasClient {
  if (sharedClient === null) {
    sharedClient = new SchemasClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SchemasClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateDiscoverer",
    description: "Creates a discoverer that tracks schemas found on an event bus.",
    method: "POST",
    path: "/v1/discoverers",
    inputSchema: z.object({
      Description: z.string().max(256).optional().describe("A description for the discoverer."),
      SourceArn: z.string().min(20).max(1600).describe("The ARN of the event bus."),
      CrossAccount: z
        .boolean()
        .optional()
        .describe("Support discovery of schemas in events sent from another account."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createDiscoverer(input as CreateDiscovererRequest),
  }),
  defineTool({
    name: "ListDiscoverers",
    description: "List the discoverers, optionally filtered by ID or source ARN prefix.",
    method: "GET",
    path: "/v1/discoverers",
    inputSchema: z.object({
      discovererIdPrefix: z.string().optional(),
      limit: limitSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      sourceArnPrefix: z.string().optional(),
      Limit: z.string().optional().describe("Pagination limit."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listDiscoverers(input),
  }),
  defineTool({
    name: "CreateRegistry",
    description: "Creates a registry with the given name.",
    method: "POST",
    path: "/v1/registries/name/{registryName}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      Description: z.string().max(256).optional().describe("A description of the registry."),
      tags: tagsSchema.optional(),
    }),
    handler: ({ registryName, ...body }, client) =>
      client.createRegistry(registryName, body as CreateRegistryRequest),
  }),
  defineTool({
    name: "DeleteRegistry",
    description: "Deletes a registry.",
    method: "DELETE",
    path: "/v1/registries/name/{registryName}",
    inputSchema: z.object({ registryName: registryNameSchema }),
    handler: ({ registryName }, client) => client.deleteRegistry(registryName),
  }),
  defineTool({
    name: "DescribeRegistry",
    description: "Describes a registry.",
    method: "GET",
    path: "/v1/registries/name/{registryName}",
    inputSchema: z.object({ registryName: registryNameSchema }),
    handler: ({ registryName }, client) => client.describeRegistry(registryName),
  }),
  defineTool({
    name: "UpdateRegistry",
    description: "Updates a registry description.",
    method: "PUT",
    path: "/v1/registries/name/{registryName}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      Description: z.string().max(256).optional().describe("The description of the registry."),
    }),
    handler: ({ registryName, ...body }, client) =>
      client.updateRegistry(registryName, body as UpdateRegistryRequest),
  }),
  defineTool({
    name: "CreateSchema",
    description: "Creates a schema definition inside a registry.",
    method: "POST",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      Content: z.string().min(1).max(100000).describe("The source of the schema definition."),
      Description: z.string().max(256).optional(),
      tags: tagsSchema.optional(),
      Type: schemaTypeSchema,
    }),
    handler: ({ registryName, schemaName, ...body }, client) =>
      client.createSchema(registryName, schemaName, body as CreateSchemaRequest),
  }),
  defineTool({
    name: "DeleteSchema",
    description: "Deletes a schema definition.",
    method: "DELETE",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    inputSchema: z.object({ registryName: registryNameSchema, schemaName: schemaNameSchema }),
    handler: ({ registryName, schemaName }, client) => client.deleteSchema(registryName, schemaName),
  }),
  defineTool({
    name: "DescribeSchema",
    description: "Retrieves a schema definition, optionally at a specific version.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      schemaVersion: schemaVersionSchema.optional(),
    }),
    handler: ({ registryName, schemaName, schemaVersion }, client) =>
      client.describeSchema(registryName, schemaName, { schemaVersion }),
  }),
  defineTool({
    name: "UpdateSchema",
    description: "Updates a schema definition.",
    method: "PUT",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      ClientTokenId: z.string().max(36).optional(),
      Content: z.string().min(1).max(100000).optional(),
      Description: z.string().max(256).optional(),
      Type: schemaTypeSchema.optional(),
    }),
    handler: ({ registryName, schemaName, ...body }, client) =>
      client.updateSchema(registryName, schemaName, body as UpdateSchemaRequest),
  }),
  defineTool({
    name: "DeleteDiscoverer",
    description: "Deletes a discoverer.",
    method: "DELETE",
    path: "/v1/discoverers/id/{discovererId}",
    inputSchema: z.object({ discovererId: discovererIdSchema }),
    handler: ({ discovererId }, client) => client.deleteDiscoverer(discovererId),
  }),
  defineTool({
    name: "DescribeDiscoverer",
    description: "Describes a discoverer.",
    method: "GET",
    path: "/v1/discoverers/id/{discovererId}",
    inputSchema: z.object({ discovererId: discovererIdSchema }),
    handler: ({ discovererId }, client) => client.describeDiscoverer(discovererId),
  }),
  defineTool({
    name: "UpdateDiscoverer",
    description: "Updates the description or cross-account support of a discoverer.",
    method: "PUT",
    path: "/v1/discoverers/id/{discovererId}",
    inputSchema: z.object({
      discovererId: discovererIdSchema,
      Description: z.string().max(256).optional(),
      CrossAccount: z.boolean().optional(),
    }),
    handler: ({ discovererId, ...body }, client) =>
      client.updateDiscoverer(discovererId, body as UpdateDiscovererRequest),
  }),
  defineTool({
    name: "DeleteResourcePolicy",
    description: "Deletes the resource-based policy attached to a registry.",
    method: "DELETE",
    path: "/v1/policy",
    inputSchema: z.object({ registryName: registryNameSchema.optional() }),
    handler: ({ registryName }, client) => client.deleteResourcePolicy({ registryName }),
  }),
  defineTool({
    name: "GetResourcePolicy",
    description: "Retrieves the resource-based policy attached to a registry.",
    method: "GET",
    path: "/v1/policy",
    inputSchema: z.object({ registryName: registryNameSchema.optional() }),
    handler: ({ registryName }, client) => client.getResourcePolicy({ registryName }),
  }),
  defineTool({
    name: "PutResourcePolicy",
    description: "Attaches a resource-based policy to a registry.",
    method: "PUT",
    path: "/v1/policy",
    inputSchema: z.object({
      registryName: registryNameSchema.optional(),
      Policy: z.string().min(1).describe("The resource-based policy document."),
      RevisionId: z.string().optional().describe("The revision ID of the policy."),
    }),
    handler: ({ registryName, ...body }, client) =>
      client.putResourcePolicy(body as PutResourcePolicyRequest, { registryName }),
  }),
  defineTool({
    name: "DeleteSchemaVersion",
    description: "Deletes a specific schema version.",
    method: "DELETE",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/version/{schemaVersion}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      schemaVersion: schemaVersionSchema,
    }),
    handler: ({ registryName, schemaName, schemaVersion }, client) =>
      client.deleteSchemaVersion(registryName, schemaName, schemaVersion),
  }),
  defineTool({
    name: "DescribeCodeBinding",
    description: "Describes the code binding URI for a schema and language.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      language: languageSchema,
      schemaVersion: schemaVersionSchema.optional(),
    }),
    handler: ({ registryName, schemaName, language, schemaVersion }, client) =>
      client.describeCodeBinding(registryName, schemaName, language, { schemaVersion }),
  }),
  defineTool({
    name: "PutCodeBinding",
    description: "Starts generating a code binding for a schema and language.",
    method: "POST",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      language: languageSchema,
      schemaVersion: schemaVersionSchema.optional(),
    }),
    handler: ({ registryName, schemaName, language, schemaVersion }, client) =>
      client.putCodeBinding(registryName, schemaName, language, { schemaVersion }),
  }),
  defineTool({
    name: "ExportSchema",
    description: "Exports a schema definition in the requested format.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/export#type",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      type: z.string().min(1).describe("The export format of the schema."),
      schemaVersion: schemaVersionSchema.optional(),
    }),
    handler: ({ registryName, schemaName, type, schemaVersion }, client) =>
      client.exportSchema(registryName, schemaName, type, { schemaVersion }),
  }),
  defineTool({
    name: "GetCodeBindingSource",
    description: "Downloads the source of a generated code binding.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/language/{language}/source",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      language: languageSchema,
      schemaVersion: schemaVersionSchema.optional(),
    }),
    handler: ({ registryName, schemaName, language, schemaVersion }, client) =>
      client.getCodeBindingSource(registryName, schemaName, language, { schemaVersion }),
  }),
  defineTool({
    name: "GetDiscoveredSchema",
    description: "Infers a schema from a sample of events.",
    method: "POST",
    path: "/v1/discover",
    inputSchema: z.object({
      Events: z
        .array(z.string().min(1).max(100000))
        .min(1)
        .max(10)
        .describe("JSON encoded events used to generate the schema."),
      Type: schemaTypeSchema,
    }),
    handler: (input, client) => client.getDiscoveredSchema(input as GetDiscoveredSchemaRequest),
  }),
  defineTool({
    name: "ListRegistries",
    description: "Lists the registries.",
    method: "GET",
    path: "/v1/registries",
    inputSchema: z.object({
      limit: limitSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      registryNamePrefix: z.string().optional(),
      scope: z.string().optional().describe("Either Local or AWS."),
      Limit: z.string().optional().describe("Pagination limit."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listRegistries(input),
  }),
  defineTool({
    name: "ListSchemaVersions",
    description: "Provides a list of the schema versions and related information.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/name/{schemaName}/versions",
    inputSchema: z.object({
      registryName: registryNameSchema,
      schemaName: schemaNameSchema,
      limit: limitSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      Limit: z.string().optional().describe("Pagination limit."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: ({ registryName, schemaName, ...query }, client) =>
      client.listSchemaVersions(registryName, schemaName, query),
  }),
  defineTool({
    name: "ListSchemas",
    description: "Lists the schemas in a registry.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas",
    inputSchema: z.object({
      registryName: registryNameSchema,
      limit: limitSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      schemaNamePrefix: z.string().optional(),
      Limit: z.string().optional().describe("Pagination limit."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: ({ registryName, ...query }, client) => client.listSchemas(registryName, query),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Get the tags for a resource.",
    method: "GET",
    path: "/tags/{resource-arn}",
    inputSchema: z.object({ "resource-arn": resourceArnSchema }),
    handler: ({ "resource-arn": resourceArn }, client) => client.listTagsForResource(resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a resource.",
    method: "POST",
    path: "/tags/{resource-arn}",
    inputSchema: z.object({
      "resource-arn": resourceArnSchema,
      tags: tagsSchema,
    }),
    handler: ({ "resource-arn": resourceArn, tags }, client) =>
      client.tagResource(resourceArn, { tags } as TagResourceRequest),
  }),
  defineTool({
    name: "SearchSchemas",
    description: "Searches the schemas in a registry by keyword.",
    method: "GET",
    path: "/v1/registries/name/{registryName}/schemas/search#keywords",
    inputSchema: z.object({
      registryName: registryNameSchema,
      keywords: z.string().min(1).describe("Comma separated keywords to search for."),
      limit: limitSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      Limit: z.string().optional().describe("Pagination limit."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: ({ registryName, ...query }, client) => client.searchSchemas(registryName, query),
  }),
  defineTool({
    name: "StartDiscoverer",
    description: "Starts a discoverer.",
    method: "POST",
    path: "/v1/discoverers/id/{discovererId}/start",
    inputSchema: z.object({ discovererId: discovererIdSchema }),
    handler: ({ discovererId }, client) => client.startDiscoverer(discovererId),
  }),
  defineTool({
    name: "StopDiscoverer",
    description: "Stops a discoverer.",
    method: "POST",
    path: "/v1/discoverers/id/{discovererId}/stop",
    inputSchema: z.object({ discovererId: discovererIdSchema }),
    handler: ({ discovererId }, client) => client.stopDiscoverer(discovererId),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "DELETE",
    path: "/tags/{resource-arn}#tagKeys",
    inputSchema: z.object({
      "resource-arn": resourceArnSchema,
      tagKeys: z.array(z.string()).min(1).describe("Keys of key-value pairs to remove."),
    }),
    handler: ({ "resource-arn": resourceArn, tagKeys }, client) =>
      client.untagResource(resourceArn, tagKeys),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SchemasClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
