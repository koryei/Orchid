import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Bigtable Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-bigtableadmin-v2-openapi";
const SERVER_VERSION = "v2";

const viewSchema = z
  .enum(["VIEW_UNSPECIFIED", "NAME_ONLY", "SCHEMA_VIEW", "REPLICATION_VIEW", "ENCRYPTION_VIEW", "STATS_VIEW", "FULL"])
  .optional()
  .describe("The view to be applied to the returned resource's fields.");

const commonFields = {
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota user for server-side quota accounting."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
};

const bodySchema = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("JSON request body as described by the OpenAPI request schema.");

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Required resource name, e.g. projects/p/instances/i/tables/t."),
    ignoreWarnings: z.boolean().optional().describe("If true, ignore safety checks."),
    updateMask: z.string().min(1).optional().describe("Field mask of the fields to update."),
    view: viewSchema,
    pageSize: z.number().int().optional().describe("Maximum number of results per page."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response."),
    filter: z.string().min(1).optional().describe("Filter expression for list results."),
    ...commonFields,
    body: bodySchema,
  })
  .strict();

const parentSchema = z
  .object({
    parent: z.string().min(1).describe("Required parent resource name, e.g. projects/p/instances/i."),
    appProfileId: z.string().min(1).optional().describe("The ID of the new app profile."),
    backupId: z.string().min(1).optional().describe("The ID of the new backup."),
    clusterId: z.string().min(1).optional().describe("The ID of the new cluster."),
    ignoreWarnings: z.boolean().optional().describe("If true, ignore safety checks."),
    pageSize: z.number().int().optional().describe("Maximum number of results per page."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response."),
    filter: z.string().min(1).optional().describe("Filter expression for list results."),
    orderBy: z.string().min(1).optional().describe("Sort order for list results."),
    startTime: z.string().min(1).optional().describe("Start of a time range (RFC 3339)."),
    endTime: z.string().min(1).optional().describe("End of a time range (RFC 3339)."),
    view: viewSchema,
    ...commonFields,
    body: bodySchema,
  })
  .strict();

const resourceSchema = z
  .object({
    resource: z.string().min(1).describe("Required resource name of the table or backup."),
    ...commonFields,
    body: bodySchema,
  })
  .strict();

type NameInput = z.infer<typeof nameSchema>;
type ParentInput = z.infer<typeof parentSchema>;
type ResourceInput = z.infer<typeof resourceSchema>;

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

function nameQuery(input: NameInput): QueryOptions {
  const { name: _name, body: _body, ...rest } = input;
  return rest;
}

function parentQuery(input: ParentInput): QueryOptions {
  const { parent: _parent, body: _body, ...rest } = input;
  return rest;
}

function resourceQuery(input: ResourceInput): QueryOptions {
  const { resource: _resource, body: _body, ...rest } = input;
  return rest;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tables_delete",
      description: "Permanently deletes a specified table and all of its data (DELETE /v2/{name}).",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "bigtableadmin.projects.instances.tables.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) => client.tablesDelete({ ...nameQuery(parsed), name: parsed.name })),
    },
    {
      name: "tables_get",
      description: "Gets metadata information about the specified table (GET /v2/{name}).",
      method: "GET",
      path: "/v2/{name}",
      operationId: "bigtableadmin.projects.instances.tables.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) => client.tablesGet({ ...nameQuery(parsed), name: parsed.name })),
    },
    {
      name: "tables_patch",
      description: "Updates a specified table (PATCH /v2/{name}).",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "bigtableadmin.projects.instances.tables.patch",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.tablesPatch({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "clusters_update",
      description: "Updates a cluster within an instance (PUT /v2/{name}).",
      method: "PUT",
      path: "/v2/{name}",
      operationId: "bigtableadmin.projects.instances.clusters.update",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.clustersUpdate({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations for this service (GET /v2/{name}/locations).",
      method: "GET",
      path: "/v2/{name}/locations",
      operationId: "bigtableadmin.projects.locations.list",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) => client.locationsList({ ...nameQuery(parsed), name: parsed.name })),
    },
    {
      name: "operations_list",
      description: "Lists operations that match the specified filter (GET /v2/{name}/operations).",
      method: "GET",
      path: "/v2/{name}/operations",
      operationId: "bigtableadmin.operations.projects.operations.list",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) => client.operationsList({ ...nameQuery(parsed), name: parsed.name })),
    },
    {
      name: "tables_check_consistency",
      description:
        "Checks replication consistency based on a consistency token (POST /v2/{name}:checkConsistency).",
      method: "POST",
      path: "/v2/{name}:checkConsistency",
      operationId: "bigtableadmin.projects.instances.tables.checkConsistency",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.tablesCheckConsistency({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "tables_drop_row_range",
      description: "Permanently drops a row range from a specified table (POST /v2/{name}:dropRowRange).",
      method: "POST",
      path: "/v2/{name}:dropRowRange",
      operationId: "bigtableadmin.projects.instances.tables.dropRowRange",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.tablesDropRowRange({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "tables_generate_consistency_token",
      description: "Generates a consistency token for a table (POST /v2/{name}:generateConsistencyToken).",
      method: "POST",
      path: "/v2/{name}:generateConsistencyToken",
      operationId: "bigtableadmin.projects.instances.tables.generateConsistencyToken",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.tablesGenerateConsistencyToken({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "tables_modify_column_families",
      description: "Performs column family modifications on a table (POST /v2/{name}:modifyColumnFamilies).",
      method: "POST",
      path: "/v2/{name}:modifyColumnFamilies",
      operationId: "bigtableadmin.projects.instances.tables.modifyColumnFamilies",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.tablesModifyColumnFamilies({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "tables_undelete",
      description: "Restores a specified table which was accidentally deleted (POST /v2/{name}:undelete).",
      method: "POST",
      path: "/v2/{name}:undelete",
      operationId: "bigtableadmin.projects.instances.tables.undelete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, (parsed) =>
          client.tablesUndelete({ ...nameQuery(parsed), name: parsed.name }, parsed.body)
        ),
    },
    {
      name: "app_profiles_list",
      description: "Lists information about app profiles in an instance (GET /v2/{parent}/appProfiles).",
      method: "GET",
      path: "/v2/{parent}/appProfiles",
      operationId: "bigtableadmin.projects.instances.appProfiles.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.appProfilesList({ ...parentQuery(parsed), parent: parsed.parent })
        ),
    },
    {
      name: "app_profiles_create",
      description: "Creates an app profile within an instance (POST /v2/{parent}/appProfiles).",
      method: "POST",
      path: "/v2/{parent}/appProfiles",
      operationId: "bigtableadmin.projects.instances.appProfiles.create",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.appProfilesCreate({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "backups_list",
      description: "Lists Cloud Bigtable backups (GET /v2/{parent}/backups).",
      method: "GET",
      path: "/v2/{parent}/backups",
      operationId: "bigtableadmin.projects.instances.clusters.backups.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) => client.backupsList({ ...parentQuery(parsed), parent: parsed.parent })),
    },
    {
      name: "backups_create",
      description: "Starts creating a new Cloud Bigtable backup (POST /v2/{parent}/backups).",
      method: "POST",
      path: "/v2/{parent}/backups",
      operationId: "bigtableadmin.projects.instances.clusters.backups.create",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.backupsCreate({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "backups_copy",
      description:
        "Copies a Cloud Bigtable backup to a new backup in the destination cluster (POST /v2/{parent}/backups:copy).",
      method: "POST",
      path: "/v2/{parent}/backups:copy",
      operationId: "bigtableadmin.projects.instances.clusters.backups.copy",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.backupsCopy({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "clusters_list",
      description: "Lists information about clusters in an instance (GET /v2/{parent}/clusters).",
      method: "GET",
      path: "/v2/{parent}/clusters",
      operationId: "bigtableadmin.projects.instances.clusters.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) => client.clustersList({ ...parentQuery(parsed), parent: parsed.parent })),
    },
    {
      name: "clusters_create",
      description: "Creates a cluster within an instance (POST /v2/{parent}/clusters).",
      method: "POST",
      path: "/v2/{parent}/clusters",
      operationId: "bigtableadmin.projects.instances.clusters.create",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.clustersCreate({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "hot_tablets_list",
      description: "Lists hot tablets in a cluster, within the time range provided (GET /v2/{parent}/hotTablets).",
      method: "GET",
      path: "/v2/{parent}/hotTablets",
      operationId: "bigtableadmin.projects.instances.clusters.hotTablets.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.hotTabletsList({ ...parentQuery(parsed), parent: parsed.parent })
        ),
    },
    {
      name: "instances_list",
      description: "Lists information about instances in a project (GET /v2/{parent}/instances).",
      method: "GET",
      path: "/v2/{parent}/instances",
      operationId: "bigtableadmin.projects.instances.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.instancesList({ ...parentQuery(parsed), parent: parsed.parent })
        ),
    },
    {
      name: "instances_create",
      description: "Creates an instance within a project (POST /v2/{parent}/instances).",
      method: "POST",
      path: "/v2/{parent}/instances",
      operationId: "bigtableadmin.projects.instances.create",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.instancesCreate({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "tables_list",
      description: "Lists all tables served from a specified instance (GET /v2/{parent}/tables).",
      method: "GET",
      path: "/v2/{parent}/tables",
      operationId: "bigtableadmin.projects.instances.tables.list",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) => client.tablesList({ ...parentQuery(parsed), parent: parsed.parent })),
    },
    {
      name: "tables_create",
      description: "Creates a new table in the specified instance (POST /v2/{parent}/tables).",
      method: "POST",
      path: "/v2/{parent}/tables",
      operationId: "bigtableadmin.projects.instances.tables.create",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.tablesCreate({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "tables_restore",
      description: "Creates a new table by restoring from a completed backup (POST /v2/{parent}/tables:restore).",
      method: "POST",
      path: "/v2/{parent}/tables:restore",
      operationId: "bigtableadmin.projects.instances.tables.restore",
      inputSchema: parentSchema,
      handler: (input) =>
        run(parentSchema, input, (parsed) =>
          client.tablesRestore({ ...parentQuery(parsed), parent: parsed.parent }, parsed.body)
        ),
    },
    {
      name: "tables_get_iam_policy",
      description: "Gets the access control policy for a Table or Backup resource (POST /v2/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v2/{resource}:getIamPolicy",
      operationId: "bigtableadmin.projects.instances.tables.getIamPolicy",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, (parsed) =>
          client.tablesGetIamPolicy({ ...resourceQuery(parsed), resource: parsed.resource }, parsed.body)
        ),
    },
    {
      name: "tables_set_iam_policy",
      description: "Sets the access control policy on a Table or Backup resource (POST /v2/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v2/{resource}:setIamPolicy",
      operationId: "bigtableadmin.projects.instances.tables.setIamPolicy",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, (parsed) =>
          client.tablesSetIamPolicy({ ...resourceQuery(parsed), resource: parsed.resource }, parsed.body)
        ),
    },
    {
      name: "tables_test_iam_permissions",
      description:
        "Returns permissions that the caller has on a Table or Backup resource (POST /v2/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v2/{resource}:testIamPermissions",
      operationId: "bigtableadmin.projects.instances.tables.testIamPermissions",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, (parsed) =>
          client.tablesTestIamPermissions({ ...resourceQuery(parsed), resource: parsed.resource }, parsed.body)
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
