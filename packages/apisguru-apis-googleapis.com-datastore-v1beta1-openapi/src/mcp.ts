/**
 * Semantic MCP server for the Cloud Datastore Admin API (v1beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DatastoreAdminClient,
  type GoogleDatastoreAdminV1beta1ExportEntitiesRequest,
  type GoogleDatastoreAdminV1beta1ImportEntitiesRequest,
  type JsonObject,
} from "./client";

const entityFilterSchema = z.object({
  kinds: z
    .array(z.string())
    .optional()
    .describe("If empty, then this represents all kinds."),
  namespaceIds: z
    .array(z.string())
    .optional()
    .describe("An empty list represents all namespaces; an empty string is the default namespace."),
});

const labelsSchema = z.record(z.string()).describe("Client-assigned labels.");

const exportInputSchema = z.object({
  projectId: z.string().min(1).describe("Project ID against which to make the request."),
  entityFilter: entityFilterSchema
    .optional()
    .describe("Description of what data from the project is included in the export."),
  labels: labelsSchema.optional(),
  outputUrlPrefix: z
    .string()
    .optional()
    .describe("Location for the export metadata and data files, e.g. gs://BUCKET[/NAMESPACE_PATH]."),
});

const importInputSchema = z.object({
  projectId: z.string().min(1).describe("Project ID against which to make the request."),
  entityFilter: entityFilterSchema
    .optional()
    .describe("Optionally specify which kinds/namespaces are to be imported."),
  inputUrl: z
    .string()
    .optional()
    .describe("Full resource URL of the export metadata file, e.g. gs://BUCKET/OVERALL_EXPORT_METADATA_FILE."),
  labels: labelsSchema.optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DatastoreAdminClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DatastoreAdminClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: DatastoreAdminClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: DatastoreAdminClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DatastoreAdminClient {
  if (sharedClient === null) {
    sharedClient = new DatastoreAdminClient();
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
    handler: (input: unknown, client?: DatastoreAdminClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "datastore_projects_export",
    description:
      "Exports a copy of all or a subset of entities from Cloud Datastore to another storage system such as Google Cloud Storage. The export runs in the background and returns a long-running Operation.",
    method: "POST",
    path: "/v1beta1/projects/{projectId}:export",
    inputSchema: exportInputSchema,
    handler: (input, client) => {
      const body: GoogleDatastoreAdminV1beta1ExportEntitiesRequest = {};
      if (input.entityFilter !== undefined) body.entityFilter = input.entityFilter;
      if (input.labels !== undefined) body.labels = input.labels;
      if (input.outputUrlPrefix !== undefined) body.outputUrlPrefix = input.outputUrlPrefix;
      return client.exportEntities({ projectId: input.projectId }, body);
    },
  }),
  defineTool({
    name: "datastore_projects_import",
    description:
      "Imports entities into Cloud Datastore, overwriting existing entities with the same key. The import runs in the background and returns a long-running Operation.",
    method: "POST",
    path: "/v1beta1/projects/{projectId}:import",
    inputSchema: importInputSchema,
    handler: (input, client) => {
      const body: GoogleDatastoreAdminV1beta1ImportEntitiesRequest = {};
      if (input.entityFilter !== undefined) body.entityFilter = input.entityFilter;
      if (input.inputUrl !== undefined) body.inputUrl = input.inputUrl;
      if (input.labels !== undefined) body.labels = input.labels;
      return client.importEntities({ projectId: input.projectId }, body);
    },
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
  client?: DatastoreAdminClient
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
