/**
 * Semantic MCP server for the Dataproc Metastore API (v1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MetastoreClient,
  type AlterMetadataResourceLocationRequest,
  type AlterTablePropertiesRequest,
  type Backup,
  type ExportMetadataRequest,
  type Federation,
  type JsonObject,
  type MetadataImport,
  type MoveTableToDatabaseRequest,
  type QueryMetadataRequest,
  type RestoreServiceRequest,
  type Service,
} from "./client";

const labelsSchema = z.record(z.string());

const resourceNameSchema = z
  .string()
  .min(1)
  .describe(
    "Relative resource name, e.g. projects/{project}/locations/{location}/services/{service}."
  );

const paginationSchema = {
  filter: z.string().optional().describe("Filter expression applied to list results."),
  orderBy: z.string().optional().describe("Sorting order of the results."),
  pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum results per page."),
  pageToken: z.string().optional().describe("Token from a previous page to fetch the next one."),
};

const requestIdSchema = z
  .string()
  .uuid()
  .optional()
  .describe("Idempotency token; duplicate requests are ignored for 60 minutes.");

const serviceBodySchema = z.object({
  name: z.string().optional().describe("Immutable relative resource name of the service."),
  labels: labelsSchema.optional().describe("User-defined labels."),
  network: z.string().optional().describe("Immutable VPC network resource name."),
  port: z.number().int().min(1).max(65535).optional().describe("TCP port; default 9083."),
  tier: z.enum(["TIER_UNSPECIFIED", "DEVELOPER", "ENTERPRISE"]).optional(),
  releaseChannel: z.enum(["RELEASE_CHANNEL_UNSPECIFIED", "CANARY", "STABLE"]).optional(),
  databaseType: z.enum(["DATABASE_TYPE_UNSPECIFIED", "MYSQL", "SPANNER"]).optional(),
  hiveMetastoreConfig: z
    .object({
      version: z.string().optional(),
      configOverrides: z.record(z.string()).optional(),
      endpointProtocol: z.enum(["ENDPOINT_PROTOCOL_UNSPECIFIED", "THRIFT", "GRPC"]).optional(),
    })
    .optional(),
  metadataIntegration: z
    .object({ dataCatalogConfig: z.object({ enabled: z.boolean().optional() }).optional() })
    .optional(),
  maintenanceWindow: z
    .object({
      dayOfWeek: z
        .enum([
          "DAY_OF_WEEK_UNSPECIFIED",
          "MONDAY",
          "TUESDAY",
          "WEDNESDAY",
          "THURSDAY",
          "FRIDAY",
          "SATURDAY",
          "SUNDAY",
        ])
        .optional(),
      hourOfDay: z.number().int().min(0).max(23).optional(),
    })
    .optional(),
});

const backupBodySchema = z.object({
  name: z.string().optional().describe("Immutable relative resource name of the backup."),
  description: z.string().optional().describe("Description of the backup."),
});

const federationBodySchema = z.object({
  name: z.string().optional().describe("Immutable relative resource name of the federation."),
  version: z.string().optional().describe("Apache Hive metastore version of the federation."),
  labels: labelsSchema.optional(),
  backendMetastores: z
    .record(
      z.object({
        name: z.string().optional(),
        metastoreType: z
          .enum(["METASTORE_TYPE_UNSPECIFIED", "BIGQUERY", "DATAPROC_METASTORE"])
          .optional(),
      })
    )
    .optional()
    .describe("Map of rank to backend metastore."),
});

const metadataImportBodySchema = z.object({
  name: z.string().optional().describe("Immutable relative resource name of the import."),
  description: z.string().optional().describe("Description of the metadata import."),
  databaseDump: z
    .object({
      gcsUri: z.string().optional().describe("Cloud Storage URI of the dump, starting with gs://."),
      type: z.enum(["TYPE_UNSPECIFIED", "MYSQL", "AVRO"]).optional(),
      databaseType: z.enum(["DATABASE_TYPE_UNSPECIFIED", "MYSQL"]).optional(),
      sourceDatabase: z.string().optional(),
    })
    .optional(),
});

const policySchema = z.object({
  version: z.number().int().optional(),
  etag: z.string().optional(),
  bindings: z
    .array(
      z.object({
        role: z.string().optional(),
        members: z.array(z.string()).optional(),
        condition: z
          .object({
            expression: z.string().optional(),
            title: z.string().optional(),
            description: z.string().optional(),
            location: z.string().optional(),
          })
          .optional(),
      })
    )
    .optional(),
  auditConfigs: z
    .array(z.object({ service: z.string().optional(), auditLogConfigs: z.array(z.object({})).optional() }))
    .optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MetastoreClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MetastoreClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MetastoreClient) => Promise<unknown>;
}

let sharedClient: MetastoreClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MetastoreClient {
  if (sharedClient === null) {
    sharedClient = new MetastoreClient();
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
    handler: (input: unknown, client?: MetastoreClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "deleteMigrationExecution",
    description: "Deletes a single migration execution from a metastore service.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceNameSchema, requestId: requestIdSchema }),
    handler: (input, client) => client.deleteMigrationExecution(input.name, { requestId: input.requestId }),
  }),
  defineTool({
    name: "getMetadataImport",
    description: "Gets details of a single metadata import.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceNameSchema }),
    handler: (input, client) => client.getMetadataImport(input.name),
  }),
  defineTool({
    name: "patchMetadataImport",
    description: "Updates a single metadata import; only the description field is supported.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z.object({
      name: resourceNameSchema,
      requestId: requestIdSchema,
      updateMask: z.string().optional().describe("Field mask of the fields to overwrite."),
      body: metadataImportBodySchema,
    }),
    handler: (input, client) =>
      client.patchMetadataImport(
        input.name,
        input.body as MetadataImport,
        { requestId: input.requestId, updateMask: input.updateMask }
      ),
  }),
  defineTool({
    name: "cancelOperation",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceNameSchema }),
    handler: (input, client) => client.cancelOperation(input.name, {}),
  }),
  defineTool({
    name: "listLocations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({
      name: resourceNameSchema,
      filter: paginationSchema.filter,
      pageSize: paginationSchema.pageSize,
      pageToken: paginationSchema.pageToken,
    }),
    handler: (input, client) =>
      client.listLocations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "listOperations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z.object({
      name: resourceNameSchema,
      filter: paginationSchema.filter,
      pageSize: paginationSchema.pageSize,
      pageToken: paginationSchema.pageToken,
    }),
    handler: (input, client) =>
      client.listOperations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "listBackups",
    description: "Lists backups in a metastore service.",
    method: "GET",
    path: "/v1/{parent}/backups",
    inputSchema: z.object({ parent: resourceNameSchema, ...paginationSchema }),
    handler: (input, client) =>
      client.listBackups(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "createBackup",
    description: "Creates a new backup in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/backups",
    inputSchema: z.object({
      parent: resourceNameSchema,
      backupId: z.string().min(1).max(64).optional().describe("ID used as the final name component."),
      requestId: requestIdSchema,
      body: backupBodySchema,
    }),
    handler: (input, client) =>
      client.createBackup(
        input.parent,
        input.body as Backup,
        { backupId: input.backupId, requestId: input.requestId }
      ),
  }),
  defineTool({
    name: "listFederations",
    description: "Lists federations in a project and location.",
    method: "GET",
    path: "/v1/{parent}/federations",
    inputSchema: z.object({ parent: resourceNameSchema, ...paginationSchema }),
    handler: (input, client) =>
      client.listFederations(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "createFederation",
    description: "Creates a metastore federation in a project and location.",
    method: "POST",
    path: "/v1/{parent}/federations",
    inputSchema: z.object({
      parent: resourceNameSchema,
      federationId: z.string().min(2).max(63).optional().describe("ID of the federation."),
      requestId: requestIdSchema,
      body: federationBodySchema,
    }),
    handler: (input, client) =>
      client.createFederation(
        input.parent,
        input.body as Federation,
        { federationId: input.federationId, requestId: input.requestId }
      ),
  }),
  defineTool({
    name: "listMetadataImports",
    description: "Lists metadata imports in a service.",
    method: "GET",
    path: "/v1/{parent}/metadataImports",
    inputSchema: z.object({ parent: resourceNameSchema, ...paginationSchema }),
    handler: (input, client) =>
      client.listMetadataImports(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "createMetadataImport",
    description: "Creates a new MetadataImport in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/metadataImports",
    inputSchema: z.object({
      parent: resourceNameSchema,
      metadataImportId: z.string().min(1).max(64).optional().describe("ID of the metadata import."),
      requestId: requestIdSchema,
      body: metadataImportBodySchema,
    }),
    handler: (input, client) =>
      client.createMetadataImport(
        input.parent,
        input.body as MetadataImport,
        { metadataImportId: input.metadataImportId, requestId: input.requestId }
      ),
  }),
  defineTool({
    name: "listServices",
    description: "Lists metastore services in a project and location.",
    method: "GET",
    path: "/v1/{parent}/services",
    inputSchema: z.object({ parent: resourceNameSchema, ...paginationSchema }),
    handler: (input, client) =>
      client.listServices(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "createService",
    description: "Creates a metastore service in a project and location.",
    method: "POST",
    path: "/v1/{parent}/services",
    inputSchema: z.object({
      parent: resourceNameSchema,
      serviceId: z.string().min(2).max(63).optional().describe("ID of the metastore service."),
      requestId: requestIdSchema,
      body: serviceBodySchema,
    }),
    handler: (input, client) =>
      client.createService(
        input.parent,
        input.body as Service,
        { serviceId: input.serviceId, requestId: input.requestId }
      ),
  }),
  defineTool({
    name: "getIamPolicy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z.object({
      resource: resourceNameSchema,
      requestedPolicyVersion: z
        .number()
        .int()
        .min(0)
        .max(3)
        .optional()
        .describe("Maximum policy version used to format the policy."),
    }),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, { requestedPolicyVersion: input.requestedPolicyVersion }),
  }),
  defineTool({
    name: "setIamPolicy",
    description: "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({
      resource: resourceNameSchema,
      policy: policySchema.describe("The complete policy to be applied to the resource."),
      updateMask: z.string().optional().describe("Field mask specifying which policy fields to modify."),
    }),
    handler: (input, client) =>
      client.setIamPolicy(input.resource, { policy: input.policy, updateMask: input.updateMask }),
  }),
  defineTool({
    name: "testIamPermissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({
      resource: resourceNameSchema,
      permissions: z.array(z.string().min(1)).min(1).describe("Permissions to check."),
    }),
    handler: (input, client) =>
      client.testIamPermissions(input.resource, { permissions: input.permissions }),
  }),
  defineTool({
    name: "alterLocation",
    description:
      "Alters the metadata resource location for a database, table or partition without moving data.",
    method: "POST",
    path: "/v1/{service}:alterLocation",
    inputSchema: z.object({
      service: resourceNameSchema,
      resourceName: z.string().min(1).describe("Relative metadata resource name."),
      locationUri: z.string().min(1).describe("New location URI for the metadata resource."),
    }),
    handler: (input, client) =>
      client.alterLocation(input.service, {
        resourceName: input.resourceName,
        locationUri: input.locationUri,
      } as AlterMetadataResourceLocationRequest),
  }),
  defineTool({
    name: "alterTableProperties",
    description: "Alters metadata table properties.",
    method: "POST",
    path: "/v1/{service}:alterTableProperties",
    inputSchema: z.object({
      service: resourceNameSchema,
      tableName: z.string().min(1).describe("Table name as databases/{db}/tables/{table}."),
      updateMask: z.string().optional().describe("Field mask of the table properties to overwrite."),
      properties: z.record(z.string()).optional().describe("Desired property values."),
    }),
    handler: (input, client) =>
      client.alterTableProperties(input.service, {
        tableName: input.tableName,
        updateMask: input.updateMask,
        properties: input.properties,
      } as AlterTablePropertiesRequest),
  }),
  defineTool({
    name: "exportMetadata",
    description: "Exports metadata from a metastore service.",
    method: "POST",
    path: "/v1/{service}:exportMetadata",
    inputSchema: z.object({
      service: resourceNameSchema,
      destinationGcsFolder: z.string().min(1).describe("Cloud Storage folder URI, e.g. gs://bucket/folder."),
      databaseDumpType: z.enum(["TYPE_UNSPECIFIED", "MYSQL", "AVRO"]).optional(),
      requestId: requestIdSchema,
    }),
    handler: (input, client) =>
      client.exportMetadata(input.service, {
        destinationGcsFolder: input.destinationGcsFolder,
        databaseDumpType: input.databaseDumpType,
        requestId: input.requestId,
      } as ExportMetadataRequest),
  }),
  defineTool({
    name: "moveTableToDatabase",
    description: "Moves a table to another database.",
    method: "POST",
    path: "/v1/{service}:moveTableToDatabase",
    inputSchema: z.object({
      service: resourceNameSchema,
      tableName: z.string().min(1).describe("Name of the table to move."),
      dbName: z.string().min(1).describe("Database where the table currently resides."),
      destinationDbName: z.string().min(1).describe("Database where the table should be moved."),
    }),
    handler: (input, client) =>
      client.moveTableToDatabase(input.service, {
        tableName: input.tableName,
        dbName: input.dbName,
        destinationDbName: input.destinationDbName,
      } as MoveTableToDatabaseRequest),
  }),
  defineTool({
    name: "queryMetadata",
    description: "Runs a read-only SQL query against the metastore metadata database.",
    method: "POST",
    path: "/v1/{service}:queryMetadata",
    inputSchema: z.object({
      service: resourceNameSchema,
      query: z.string().min(1).describe("Read-only SQL query."),
    }),
    handler: (input, client) => client.queryMetadata(input.service, { query: input.query } as QueryMetadataRequest),
  }),
  defineTool({
    name: "restoreService",
    description: "Restores a metastore service from a backup.",
    method: "POST",
    path: "/v1/{service}:restore",
    inputSchema: z
      .object({
        service: resourceNameSchema,
        backup: z.string().optional().describe("Relative resource name of the backup to restore."),
        backupLocation: z.string().optional().describe("Cloud Storage URI holding backup artifacts."),
        restoreType: z.enum(["RESTORE_TYPE_UNSPECIFIED", "FULL", "METADATA_ONLY"]).optional(),
        requestId: requestIdSchema,
      })
      .refine((value) => (value.backup === undefined) !== (value.backupLocation === undefined), {
        message: "Exactly one of backup or backupLocation must be provided",
      }),
    handler: (input, client) =>
      client.restoreService(input.service, {
        backup: input.backup,
        backupLocation: input.backupLocation,
        restoreType: input.restoreType,
        requestId: input.requestId,
      } as RestoreServiceRequest),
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
  client?: MetastoreClient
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
