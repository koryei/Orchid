/**
 * Semantic MCP server for the Data Lineage API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link DataLineageClient}.
 */
import { z } from "zod";
import { DataLineageClient, type ClientConfig, type Json } from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

/** Google API v1 system parameters shared by every operation. */
const systemShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project for quota and billing."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string for quota purposes, at most 40 characters."),
  upload_protocol: z.string().optional().describe('Upload protocol, e.g. "raw" or "multipart".'),
  uploadType: z.string().optional().describe('Legacy upload protocol for media, e.g. "media" or "multipart".'),
};

const resourceName = z
  .string()
  .min(1)
  .describe(
    "Required. Slash separated Google resource name, e.g. projects/p/locations/l/processes/x/runs/y/lineageEvents/z."
  );
const parentName = z
  .string()
  .min(1)
  .describe("Required. Slash separated parent resource name, e.g. projects/p/locations/l.");
const pageSize = z.number().int().positive().max(100).optional().describe("Maximum page size, capped at 100.");
const pageToken = z.string().optional().describe("Page token returned by a previous call.");
const requestId = z
  .string()
  .max(36)
  .optional()
  .describe("Unique request identifier of at most 36 ASCII characters; a UUID is recommended.");

const entityReferenceSchema = z
  .object({
    fullyQualifiedName: z
      .string()
      .optional()
      .describe("Fully Qualified Name (FQN) of the entity, e.g. bigquery:project.dataset.table."),
  })
  .strict()
  .describe("Soft reference to everything a lineage event can be attached to.");

const eventLinkSchema = z
  .object({
    source: entityReferenceSchema.optional().describe("Required. Reference to the source entity."),
    target: entityReferenceSchema.optional().describe("Required. Reference to the target entity."),
  })
  .strict();

const lineageEventSchema = z
  .object({
    name: z.string().optional().describe("Immutable resource name of the lineage event."),
    startTime: z.string().optional().describe("Required. Beginning of the transformation, as google-datetime."),
    endTime: z.string().optional().describe("End of the transformation, as google-datetime."),
    links: z.array(eventLinkSchema).max(100).optional().describe("Source-target pairs, at most 100 tuples."),
  })
  .strict()
  .describe("A lineage event represents an operation on assets.");

const originSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the reporting system, or a custom integration name."),
    sourceType: z
      .enum(["SOURCE_TYPE_UNSPECIFIED", "CUSTOM", "BIGQUERY", "DATA_FUSION", "COMPOSER", "LOOKER_STUDIO", "DATAPROC"])
      .optional()
      .describe("Type of the source reporting lineage."),
  })
  .strict();

const processSchema = z
  .object({
    name: z.string().optional().describe("Immutable resource name of the lineage process."),
    displayName: z.string().max(200).optional().describe("Human readable name, at most 200 characters."),
    attributes: z.record(jsonSchema).optional().describe("Non-semantic attributes, at most 100 entries."),
    origin: originSchema.optional().describe("Origin of this process, its runs and lineage events."),
  })
  .strict()
  .describe("A process is the definition of a data transformation operation.");

const runSchema = z
  .object({
    name: z.string().optional().describe("Immutable resource name of the run."),
    displayName: z.string().max(1024).optional().describe("Human readable name, at most 1024 characters."),
    startTime: z.string().optional().describe("Required. Timestamp of the start of the run."),
    endTime: z.string().optional().describe("Timestamp of the end of the run."),
    state: z
      .enum(["UNKNOWN", "STARTED", "COMPLETED", "FAILED", "ABORTED"])
      .optional()
      .describe("Required. State of the run."),
    attributes: z.record(jsonSchema).optional().describe("Non-semantic attributes, at most 100 entries."),
  })
  .strict()
  .describe("A lineage run represents an execution of a process that creates lineage events.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DataLineageClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function tool<TSchema extends z.ZodTypeAny, TOutput>(
  spec: ToolSpec,
  inputSchema: TSchema,
  run: (input: z.infer<TSchema>, context: McpToolContext) => Promise<TOutput>
): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input, context) => run(inputSchema.parse(input), context),
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  tool(
    {
      name: "datalineage_lineageEvents_delete",
      description: "Deletes the lineage event with the specified name.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "datalineage.projects.locations.processes.runs.lineageEvents.delete",
    },
    z
      .object({
        name: resourceName,
        allowMissing: z
          .boolean()
          .optional()
          .describe("If true, the request succeeds when the lineage event is not found."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { name, ...params } = input;
      return client.deleteLineageEvent(name, params);
    }
  ),
  tool(
    {
      name: "datalineage_lineageEvents_get",
      description: "Gets details of a specified lineage event.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "datalineage.projects.locations.processes.runs.lineageEvents.get",
    },
    z.object({ name: resourceName, ...systemShape }).strict(),
    (input, { client }) => {
      const { name, ...params } = input;
      return client.getLineageEvent(name, params);
    }
  ),
  tool(
    {
      name: "datalineage_runs_patch",
      description: "Updates a run.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "datalineage.projects.locations.processes.runs.patch",
    },
    z
      .object({
        name: resourceName,
        allowMissing: z.boolean().optional().describe("If true and the run is not found, the request creates it."),
        updateMask: z.string().optional().describe("Fields to update; the whole message is updated."),
        body: runSchema.describe("Required. The run to update."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { name, body, ...params } = input;
      return client.patchRun(name, body, params);
    }
  ),
  tool(
    {
      name: "datalineage_operations_list",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "datalineage.projects.locations.operations.list",
    },
    z
      .object({
        name: resourceName,
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().positive().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { name, ...params } = input;
      return client.listOperations(name, params);
    }
  ),
  tool(
    {
      name: "datalineage_operations_cancel",
      description: "Starts asynchronous cancellation on a long-running operation.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "datalineage.projects.locations.operations.cancel",
    },
    z
      .object({
        name: resourceName,
        body: z.object({}).strict().optional().describe("The cancel operation request body."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { name, ...params } = input;
      return client.cancelOperation(name, {}, params);
    }
  ),
  tool(
    {
      name: "datalineage_lineageEvents_list",
      description: "Lists lineage events in the given project and location.",
      method: "GET",
      path: "/v1/{parent}/lineageEvents",
      operationId: "datalineage.projects.locations.processes.runs.lineageEvents.list",
    },
    z.object({ parent: parentName, pageSize, pageToken, ...systemShape }).strict(),
    (input, { client }) => {
      const { parent, ...params } = input;
      return client.listLineageEvents(parent, params);
    }
  ),
  tool(
    {
      name: "datalineage_lineageEvents_create",
      description: "Creates a new lineage event.",
      method: "POST",
      path: "/v1/{parent}/lineageEvents",
      operationId: "datalineage.projects.locations.processes.runs.lineageEvents.create",
    },
    z
      .object({
        parent: parentName,
        requestId,
        body: lineageEventSchema.describe("Required. The lineage event to create."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { parent, body, ...params } = input;
      return client.createLineageEvent(parent, body, params);
    }
  ),
  tool(
    {
      name: "datalineage_processes_list",
      description: "Lists processes in the given project and location, descending by insertion time.",
      method: "GET",
      path: "/v1/{parent}/processes",
      operationId: "datalineage.projects.locations.processes.list",
    },
    z.object({ parent: parentName, pageSize, pageToken, ...systemShape }).strict(),
    (input, { client }) => {
      const { parent, ...params } = input;
      return client.listProcesses(parent, params);
    }
  ),
  tool(
    {
      name: "datalineage_processes_create",
      description: "Creates a new process.",
      method: "POST",
      path: "/v1/{parent}/processes",
      operationId: "datalineage.projects.locations.processes.create",
    },
    z
      .object({
        parent: parentName,
        requestId,
        body: processSchema.describe("Required. The process to create."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { parent, body, ...params } = input;
      return client.createProcess(parent, body, params);
    }
  ),
  tool(
    {
      name: "datalineage_runs_list",
      description: "Lists runs in the given project and location, descending by start time.",
      method: "GET",
      path: "/v1/{parent}/runs",
      operationId: "datalineage.projects.locations.processes.runs.list",
    },
    z.object({ parent: parentName, pageSize, pageToken, ...systemShape }).strict(),
    (input, { client }) => {
      const { parent, ...params } = input;
      return client.listRuns(parent, params);
    }
  ),
  tool(
    {
      name: "datalineage_runs_create",
      description: "Creates a new run.",
      method: "POST",
      path: "/v1/{parent}/runs",
      operationId: "datalineage.projects.locations.processes.runs.create",
    },
    z
      .object({
        parent: parentName,
        requestId,
        body: runSchema.describe("Required. The run to create."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { parent, body, ...params } = input;
      return client.createRun(parent, body, params);
    }
  ),
  tool(
    {
      name: "datalineage_batchSearchLinkProcesses",
      description: "Retrieves information about lineage processes associated with specific links.",
      method: "POST",
      path: "/v1/{parent}:batchSearchLinkProcesses",
      operationId: "datalineage.projects.locations.batchSearchLinkProcesses",
    },
    z
      .object({
        parent: parentName,
        body: z
          .object({
            links: z
              .array(z.string())
              .max(100)
              .optional()
              .describe("Required. Links to check, at most 100, as projects/p/locations/l/links/x."),
            pageSize: z.number().int().positive().optional().describe("Maximum number of processes to return."),
            pageToken: z.string().optional().describe("Page token from a previous call."),
          })
          .strict()
          .describe("Required. The batch search request."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { parent, body, ...params } = input;
      return client.batchSearchLinkProcesses(parent, body, params);
    }
  ),
  tool(
    {
      name: "datalineage_searchLinks",
      description: "Retrieves a list of links connected to a specific asset.",
      method: "POST",
      path: "/v1/{parent}:searchLinks",
      operationId: "datalineage.projects.locations.searchLinks",
    },
    z
      .object({
        parent: parentName,
        body: z
          .object({
            source: entityReferenceSchema.optional().describe("Asset whose downstream links should be returned."),
            target: entityReferenceSchema.optional().describe("Asset whose upstream links should be returned."),
            pageSize: z.number().int().positive().max(100).optional().describe("Maximum number of links to return."),
            pageToken: z.string().optional().describe("Page token from a previous call."),
          })
          .strict()
          .describe("Required. The search links request."),
        ...systemShape,
      })
      .strict(),
    (input, { client }) => {
      const { parent, body, ...params } = input;
      return client.searchLinks(parent, body, params);
    }
  ),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new DataLineageClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const selected = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!selected) throw new Error(`Unknown MCP tool: ${name}`);
  return selected.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
  }));
}
