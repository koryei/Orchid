/**
 * Semantic MCP server for the BigQuery API (v2).
 *
 * Each tool maps 1:1 onto an OpenAPI operation and is wired to the SDK client.
 */
import { z } from "zod";
import { BigQueryApi, type HttpMethod, type QueryParams, type SDKResponse } from "./client.js";

type QueryKind = "string" | "integer" | "boolean" | "stringArray";

interface ToolSpec {
  name: string;
  method: HttpMethod;
  path: string;
  summary: string;
  pathParams?: string[];
  query?: Record<string, QueryKind>;
  body?: boolean;
}

const COMMON_QUERY = {
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().optional(),
  uploadType: z.string().optional(),
  upload_protocol: z.string().optional(),
  "$.xgafv": z.enum(["1", "2"]).optional(),
} as const;

const COMMON_QUERY_KEYS = Object.keys(COMMON_QUERY);

const queryField = (kind: QueryKind) => {
  switch (kind) {
    case "integer":
      return z.number().int().optional();
    case "boolean":
      return z.boolean().optional();
    case "stringArray":
      return z.array(z.string()).optional();
    default:
      return z.string().optional();
  }
};

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape, "strict">;
  handler: (args: unknown, client: BigQueryApi) => Promise<SDKResponse<unknown>>;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "bigquery.projects.list",
    method: "GET",
    path: "/projects",
    summary: "RPC to list projects to which the user has been granted any project role.",
    query: { maxResults: "integer", pageToken: "string" },
  },
  {
    name: "bigquery.datasets.list",
    method: "GET",
    path: "/projects/{projectId}/datasets",
    summary: "Lists all datasets in the specified project to which the user has been granted the READER dataset role.",
    pathParams: ["projectId"],
    query: { all: "boolean", filter: "string", maxResults: "integer", pageToken: "string" },
  },
  {
    name: "bigquery.datasets.insert",
    method: "POST",
    path: "/projects/{projectId}/datasets",
    summary: "Creates a new empty dataset.",
    pathParams: ["projectId"],
    body: true,
  },
  {
    name: "bigquery.datasets.delete",
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}",
    summary: "Deletes the dataset specified by the datasetId value.",
    pathParams: ["projectId", "datasetId"],
    query: { deleteContents: "boolean" },
  },
  {
    name: "bigquery.datasets.get",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}",
    summary: "Returns the dataset specified by datasetID.",
    pathParams: ["projectId", "datasetId"],
    query: { datasetView: "string" },
  },
  {
    name: "bigquery.datasets.patch",
    method: "PATCH",
    path: "/projects/{projectId}/datasets/{datasetId}",
    summary: "Updates information in an existing dataset, replacing only the provided fields.",
    pathParams: ["projectId", "datasetId"],
    body: true,
  },
  {
    name: "bigquery.datasets.update",
    method: "PUT",
    path: "/projects/{projectId}/datasets/{datasetId}",
    summary: "Updates information in an existing dataset, replacing the entire dataset resource.",
    pathParams: ["projectId", "datasetId"],
    body: true,
  },
  {
    name: "bigquery.models.list",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/models",
    summary: "Lists all models in the specified dataset. Requires the READER dataset role.",
    pathParams: ["projectId", "datasetId"],
    query: { maxResults: "integer", pageToken: "string" },
  },
  {
    name: "bigquery.models.delete",
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
    summary: "Deletes the model specified by modelId from the dataset.",
    pathParams: ["projectId", "datasetId", "modelId"],
  },
  {
    name: "bigquery.models.get",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
    summary: "Gets the specified model resource by model ID.",
    pathParams: ["projectId", "datasetId", "modelId"],
  },
  {
    name: "bigquery.models.patch",
    method: "PATCH",
    path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
    summary: "Patch specific fields in the specified model.",
    pathParams: ["projectId", "datasetId", "modelId"],
    body: true,
  },
  {
    name: "bigquery.routines.list",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/routines",
    summary: "Lists all routines in the specified dataset. Requires the READER dataset role.",
    pathParams: ["projectId", "datasetId"],
    query: { filter: "string", maxResults: "integer", pageToken: "string", readMask: "string" },
  },
  {
    name: "bigquery.routines.insert",
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}/routines",
    summary: "Creates a new routine in the dataset.",
    pathParams: ["projectId", "datasetId"],
    body: true,
  },
  {
    name: "bigquery.routines.delete",
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
    summary: "Deletes the routine specified by routineId from the dataset.",
    pathParams: ["projectId", "datasetId", "routineId"],
  },
  {
    name: "bigquery.routines.get",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
    summary: "Gets the specified routine resource by routine ID.",
    pathParams: ["projectId", "datasetId", "routineId"],
    query: { readMask: "string" },
  },
  {
    name: "bigquery.routines.update",
    method: "PUT",
    path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
    summary: "Updates information in an existing routine, replacing the entire Routine resource.",
    pathParams: ["projectId", "datasetId", "routineId"],
    body: true,
  },
  {
    name: "bigquery.tables.list",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables",
    summary: "Lists all tables in the specified dataset. Requires the READER dataset role.",
    pathParams: ["projectId", "datasetId"],
    query: { maxResults: "integer", pageToken: "string" },
  },
  {
    name: "bigquery.tables.insert",
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}/tables",
    summary: "Creates a new, empty table in the dataset.",
    pathParams: ["projectId", "datasetId"],
    body: true,
  },
  {
    name: "bigquery.tables.delete",
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    summary: "Deletes the table specified by tableId from the dataset.",
    pathParams: ["projectId", "datasetId", "tableId"],
  },
  {
    name: "bigquery.tables.get",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    summary: "Gets the specified table resource by table ID.",
    pathParams: ["projectId", "datasetId", "tableId"],
    query: { selectedFields: "string", view: "string" },
  },
  {
    name: "bigquery.tables.patch",
    method: "PATCH",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    summary: "Updates information in an existing table, replacing only the provided fields.",
    pathParams: ["projectId", "datasetId", "tableId"],
    query: { autodetect_schema: "boolean" },
    body: true,
  },
  {
    name: "bigquery.tables.update",
    method: "PUT",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    summary: "Updates information in an existing table, replacing the entire Table resource.",
    pathParams: ["projectId", "datasetId", "tableId"],
    query: { autodetect_schema: "boolean" },
    body: true,
  },
  {
    name: "bigquery.tabledata.list",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/data",
    summary: "List the content of a table in rows.",
    pathParams: ["projectId", "datasetId", "tableId"],
    query: {
      "formatOptions.useInt64Timestamp": "boolean",
      maxResults: "integer",
      pageToken: "string",
      selectedFields: "string",
      startIndex: "string",
    },
  },
  {
    name: "bigquery.tabledata.insertAll",
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/insertAll",
    summary: "Streams data into BigQuery one record at a time without needing to run a load job.",
    pathParams: ["projectId", "datasetId", "tableId"],
    body: true,
  },
  {
    name: "bigquery.rowAccessPolicies.list",
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/rowAccessPolicies",
    summary: "Lists all row access policies on the specified table.",
    pathParams: ["projectId", "datasetId", "tableId"],
    query: { pageSize: "integer", pageToken: "string" },
  },
  {
    name: "bigquery.datasets.undelete",
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}:undelete",
    summary: "Undeletes a dataset which is within the time travel window based on datasetId.",
    pathParams: ["projectId", "datasetId"],
    body: true,
  },
  {
    name: "bigquery.jobs.list",
    method: "GET",
    path: "/projects/{projectId}/jobs",
    summary: "Lists all jobs that you started in the specified project.",
    pathParams: ["projectId"],
    query: {
      allUsers: "boolean",
      maxCreationTime: "string",
      maxResults: "integer",
      minCreationTime: "string",
      pageToken: "string",
      parentJobId: "string",
      projection: "string",
      stateFilter: "stringArray",
    },
  },
  {
    name: "bigquery.jobs.insert",
    method: "POST",
    path: "/projects/{projectId}/jobs",
    summary: "Starts a new asynchronous job.",
    pathParams: ["projectId"],
    body: true,
  },
  {
    name: "bigquery.jobs.get",
    method: "GET",
    path: "/projects/{projectId}/jobs/{jobId}",
    summary: "Returns information about a specific job.",
    pathParams: ["projectId", "jobId"],
    query: { location: "string" },
  },
  {
    name: "bigquery.jobs.cancel",
    method: "POST",
    path: "/projects/{projectId}/jobs/{jobId}/cancel",
    summary: "Requests that a job be cancelled.",
    pathParams: ["projectId", "jobId"],
    query: { location: "string" },
  },
  {
    name: "bigquery.jobs.delete",
    method: "DELETE",
    path: "/projects/{projectId}/jobs/{jobId}/delete",
    summary: "Requests the deletion of the metadata of a job.",
    pathParams: ["projectId", "jobId"],
    query: { location: "string" },
  },
  {
    name: "bigquery.jobs.query",
    method: "POST",
    path: "/projects/{projectId}/queries",
    summary: "Runs a BigQuery SQL query synchronously and returns query results if it completes in time.",
    pathParams: ["projectId"],
    body: true,
  },
  {
    name: "bigquery.jobs.getQueryResults",
    method: "GET",
    path: "/projects/{projectId}/queries/{jobId}",
    summary: "RPC to get the results of a query job.",
    pathParams: ["projectId", "jobId"],
    query: {
      "formatOptions.useInt64Timestamp": "boolean",
      location: "string",
      maxResults: "integer",
      pageToken: "string",
      startIndex: "string",
      timeoutMs: "integer",
    },
  },
  {
    name: "bigquery.projects.getServiceAccount",
    method: "GET",
    path: "/projects/{projectId}/serviceAccount",
    summary: "RPC to get the service account for a project used for interactions with Google Cloud KMS.",
    pathParams: ["projectId"],
  },
  {
    name: "bigquery.tables.getIamPolicy",
    method: "POST",
    path: "/{resource}:getIamPolicy",
    summary: "Gets the access control policy for a resource.",
    pathParams: ["resource"],
    body: true,
  },
  {
    name: "bigquery.tables.setIamPolicy",
    method: "POST",
    path: "/{resource}:setIamPolicy",
    summary: "Sets the access control policy on the specified resource.",
    pathParams: ["resource"],
    body: true,
  },
  {
    name: "bigquery.tables.testIamPermissions",
    method: "POST",
    path: "/{resource}:testIamPermissions",
    summary: "Returns permissions that a caller has on the specified resource.",
    pathParams: ["resource"],
    body: true,
  },
] as const;

function buildTool(spec: ToolSpec): McpTool {
  const shape: z.ZodRawShape = { ...COMMON_QUERY };
  for (const name of spec.pathParams ?? []) {
    shape[name] = z.string().min(1);
  }
  for (const [name, kind] of Object.entries(spec.query ?? {})) {
    shape[name] = queryField(kind);
  }
  if (spec.body) {
    shape.body = z.unknown().optional();
  }
  const inputSchema = z.object(shape).strict();
  const pathParams = spec.pathParams ?? [];
  const queryKeys = [...COMMON_QUERY_KEYS, ...Object.keys(spec.query ?? {})];

  return {
    name: spec.name,
    description: `${spec.summary} (${spec.method} ${spec.path})`,
    method: spec.method,
    path: spec.path,
    inputSchema,
    handler: async (args, client) => {
      const input = inputSchema.parse(args) as Record<string, unknown>;
      const params: Record<string, string> = {};
      for (const key of pathParams) {
        params[key] = String(input[key]);
      }
      const query: QueryParams = {};
      for (const key of queryKeys) {
        const value = input[key];
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
          query[key] = value.map((item) => String(item));
        } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[key] = value;
        }
      }
      return client.request({
        method: spec.method,
        path: spec.path,
        pathParams: params,
        options: { query, body: spec.body ? input.body : undefined },
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = TOOL_SPECS.map(buildTool);

/** Looks up a tool by its operation name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a named tool against a client instance. */
export async function callTool(name: string, args: unknown, client: BigQueryApi): Promise<SDKResponse<unknown>> {
  const tool = getTool(name);
  if (!tool) throw new Error(`unknown MCP tool "${name}"`);
  return tool.handler(args, client);
}

export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

/** Serializes the tool catalogue into plain JSON-schema-ish descriptors for MCP clients. */
export function listTools(): McpToolDescriptor[] {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema.shape as Record<string, unknown>,
  }));
}
