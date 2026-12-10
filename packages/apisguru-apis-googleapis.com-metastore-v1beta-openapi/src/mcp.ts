import { z } from "zod";
import {
  ApiError,
  DataprocMetastoreClient,
  type ClientOptions,
  type Policy,
} from "./client";
import { pageQuery } from "./pagination";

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

/** Semantic MCP server exposing every operation of the Dataproc Metastore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-metastore-v1beta-openapi";
const SERVER_VERSION = "v1beta";

/** Resource name such as `projects/p/locations/us/services/s`. */
const resourceName = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(2048)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, `${label} must be a resource name`)
    .describe(`${label} (example: projects/my-project/locations/us-central1/services/my-service)`);

const jsonObject: z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown> = z.record(z.unknown());
const stringMap: z.ZodType<Record<string, string>, z.ZodTypeDef, unknown> = z.record(z.string());

const nameSchema = z.object({ name: resourceName("name") }).strict();

const updateMetadataImportSchema = z
  .object({
    name: resourceName("name"),
    metadataImport: jsonObject.describe("MetadataImport resource body"),
    updateMask: z.string().optional().describe("Fields to overwrite"),
    requestId: z.string().optional().describe("Idempotency UUID"),
  })
  .strict();

const createBackupSchema = z
  .object({
    parent: resourceName("parent"),
    backup: jsonObject.describe("Backup resource body"),
    backupId: z.string().optional().describe("ID of the backup"),
    requestId: z.string().optional().describe("Idempotency UUID"),
  })
  .strict();

const createFederationSchema = z
  .object({
    parent: resourceName("parent"),
    federation: jsonObject.describe("Federation resource body"),
    federationId: z.string().optional().describe("ID of the federation"),
    requestId: z.string().optional().describe("Idempotency UUID"),
  })
  .strict();

const createMetadataImportSchema = z
  .object({
    parent: resourceName("parent"),
    metadataImport: jsonObject.describe("MetadataImport resource body"),
    metadataImportId: z.string().optional().describe("ID of the metadata import"),
    requestId: z.string().optional().describe("Idempotency UUID"),
  })
  .strict();

const createServiceSchema = z
  .object({
    parent: resourceName("parent"),
    service: jsonObject.describe("Service resource body"),
    serviceId: z.string().optional().describe("ID of the metastore service"),
    requestId: z.string().optional().describe("Idempotency UUID"),
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceName("resource"),
    requestedPolicyVersion: z
      .number()
      .int()
      .min(0)
      .max(3)
      .optional()
      .describe("Maximum policy version to format the policy"),
  })
  .strict();

const removeIamPolicySchema = z
  .object({
    resource: resourceName("resource"),
    asynchronous: z.boolean().optional().describe("Remove the policy asynchronously"),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceName("resource"),
    policy: jsonObject.describe("The complete IAM policy to apply"),
    updateMask: z.string().optional().describe("Field mask of the policy fields to modify"),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceName("resource"),
    permissions: z.array(z.string().min(1)).min(1).describe("Permissions to check"),
  })
  .strict();

const alterLocationSchema = z
  .object({
    service: resourceName("service"),
    resourceName: z.string().min(1).describe("Relative metadata resource name"),
    locationUri: z.string().min(1).describe("New location URI"),
  })
  .strict();

const alterTablePropertiesSchema = z
  .object({
    service: resourceName("service"),
    tableName: z.string().min(1).describe("Table name"),
    updateMask: z.string().optional().describe("Field mask of properties to overwrite"),
    properties: stringMap.optional().describe("Desired property values"),
  })
  .strict();

const exportMetadataSchema = z
  .object({
    service: resourceName("service"),
    destinationGcsFolder: z.string().min(1).describe("Cloud Storage destination folder"),
    databaseDumpType: z.enum(["TYPE_UNSPECIFIED", "MYSQL", "AVRO"]).optional(),
    requestId: z.string().optional().describe("Idempotency UUID"),
  })
  .strict();

const moveTableToDatabaseSchema = z
  .object({
    service: resourceName("service"),
    tableName: z.string().min(1).describe("Table to move"),
    dbName: z.string().min(1).describe("Database that currently holds the table"),
    destinationDbName: z.string().min(1).describe("Database to move the table into"),
  })
  .strict();

const queryMetadataSchema = z
  .object({
    service: resourceName("service"),
    query: z.string().min(1).describe("Read-only SQL query"),
  })
  .strict();

const restoreSchema = z
  .object({
    service: resourceName("service"),
    backup: z.string().optional().describe("Backup resource name"),
    backupLocation: z.string().optional().describe("Cloud Storage backup artifacts URI"),
    requestId: z.string().optional().describe("Idempotency UUID"),
    restoreType: z.enum(["RESTORE_TYPE_UNSPECIFIED", "FULL", "METADATA_ONLY"]).optional(),
  })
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

const pageFields = {
  filter: z.string().optional().describe("Filter expression (AIP-160)"),
  orderBy: z.string().optional().describe("Sort order"),
  pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum results per page"),
  pageToken: z.string().optional().describe("Token from a previous page"),
};

const listLocationsSchema = z.object({ name: resourceName("name"), ...pageFields }).strict();
const listOperationsSchema = z.object({ name: resourceName("name"), ...pageFields }).strict();
const listBackupsSchema = z.object({ parent: resourceName("parent"), ...pageFields }).strict();
const listFederationsSchema = z.object({ parent: resourceName("parent"), ...pageFields }).strict();
const listMetadataImportsSchema = z.object({ parent: resourceName("parent"), ...pageFields }).strict();
const listServicesSchema = z.object({ parent: resourceName("parent"), ...pageFields }).strict();

const cancelOperationSchema = z
  .object({
    name: resourceName("name"),
    body: jsonObject.optional().describe("CancelOperationRequest body"),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataprocMetastoreClient): readonly McpTool[] {
  return [
    {
      name: "delete_migration_execution",
      description: "Delete a single migration execution from the Dataproc Metastore API.",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "metastore.projects.locations.services.migrationExecutions.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.deleteMigrationExecution(parsed.name)),
    },
    {
      name: "get_metadata_import",
      description: "Get details of a single metadata import.",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "metastore.projects.locations.services.metadataImports.get",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, async (parsed) => client.getMetadataImport(parsed.name)),
    },
    {
      name: "update_metadata_import",
      description: "Update a metadata import; only its description field can be changed.",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "metastore.projects.locations.services.metadataImports.patch",
      inputSchema: updateMetadataImportSchema,
      handler: (input) =>
        run(updateMetadataImportSchema, input, async (parsed) =>
          client.updateMetadataImport(parsed.name, parsed.metadataImport, {
            query: {
              ...(parsed.updateMask === undefined ? {} : { updateMask: parsed.updateMask }),
              ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
            },
          })
        ),
    },
    {
      name: "list_locations",
      description: "List the supported locations for the Dataproc Metastore service.",
      method: "GET",
      path: "/v1beta/{name}/locations",
      operationId: "metastore.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, { query: pageQuery(parsed) })
        ),
    },
    {
      name: "list_operations",
      description: "List operations that match the specified filter.",
      method: "GET",
      path: "/v1beta/{name}/operations",
      operationId: "metastore.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, { query: pageQuery(parsed) })
        ),
    },
    {
      name: "cancel_operation",
      description: "Start asynchronous cancellation of a long-running operation.",
      method: "POST",
      path: "/v1beta/{name}:cancel",
      operationId: "metastore.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body ?? {})
        ),
    },
    {
      name: "list_backups",
      description: "List backups in a metastore service.",
      method: "GET",
      path: "/v1beta/{parent}/backups",
      operationId: "metastore.projects.locations.services.backups.list",
      inputSchema: listBackupsSchema,
      handler: (input) =>
        run(listBackupsSchema, input, async (parsed) =>
          client.listBackups(parsed.parent, { query: pageQuery(parsed) })
        ),
    },
    {
      name: "create_backup",
      description: "Create a new backup in a given project and location.",
      method: "POST",
      path: "/v1beta/{parent}/backups",
      operationId: "metastore.projects.locations.services.backups.create",
      inputSchema: createBackupSchema,
      handler: (input) =>
        run(createBackupSchema, input, async (parsed) =>
          client.createBackup(parsed.parent, parsed.backup, {
            query: {
              ...(parsed.backupId === undefined ? {} : { backupId: parsed.backupId }),
              ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
            },
          })
        ),
    },
    {
      name: "list_federations",
      description: "List federations in a project and location.",
      method: "GET",
      path: "/v1beta/{parent}/federations",
      operationId: "metastore.projects.locations.federations.list",
      inputSchema: listFederationsSchema,
      handler: (input) =>
        run(listFederationsSchema, input, async (parsed) =>
          client.listFederations(parsed.parent, { query: pageQuery(parsed) })
        ),
    },
    {
      name: "create_federation",
      description: "Create a metastore federation in a project and location.",
      method: "POST",
      path: "/v1beta/{parent}/federations",
      operationId: "metastore.projects.locations.federations.create",
      inputSchema: createFederationSchema,
      handler: (input) =>
        run(createFederationSchema, input, async (parsed) =>
          client.createFederation(parsed.parent, parsed.federation, {
            query: {
              ...(parsed.federationId === undefined ? {} : { federationId: parsed.federationId }),
              ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
            },
          })
        ),
    },
    {
      name: "list_metadata_imports",
      description: "List metadata imports in a metastore service.",
      method: "GET",
      path: "/v1beta/{parent}/metadataImports",
      operationId: "metastore.projects.locations.services.metadataImports.list",
      inputSchema: listMetadataImportsSchema,
      handler: (input) =>
        run(listMetadataImportsSchema, input, async (parsed) =>
          client.listMetadataImports(parsed.parent, { query: pageQuery(parsed) })
        ),
    },
    {
      name: "create_metadata_import",
      description: "Create a new metadata import in a given project and location.",
      method: "POST",
      path: "/v1beta/{parent}/metadataImports",
      operationId: "metastore.projects.locations.services.metadataImports.create",
      inputSchema: createMetadataImportSchema,
      handler: (input) =>
        run(createMetadataImportSchema, input, async (parsed) =>
          client.createMetadataImport(parsed.parent, parsed.metadataImport, {
            query: {
              ...(parsed.metadataImportId === undefined
                ? {}
                : { metadataImportId: parsed.metadataImportId }),
              ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
            },
          })
        ),
    },
    {
      name: "list_services",
      description: "List metastore services in a project and location.",
      method: "GET",
      path: "/v1beta/{parent}/services",
      operationId: "metastore.projects.locations.services.list",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(listServicesSchema, input, async (parsed) =>
          client.listServices(parsed.parent, { query: pageQuery(parsed) })
        ),
    },
    {
      name: "create_service",
      description: "Create a metastore service in a project and location.",
      method: "POST",
      path: "/v1beta/{parent}/services",
      operationId: "metastore.projects.locations.services.create",
      inputSchema: createServiceSchema,
      handler: (input) =>
        run(createServiceSchema, input, async (parsed) =>
          client.createService(parsed.parent, parsed.service, {
            query: {
              ...(parsed.serviceId === undefined ? {} : { serviceId: parsed.serviceId }),
              ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
            },
          })
        ),
    },
    {
      name: "get_iam_policy",
      description: "Get the access control policy for a metadata resource.",
      method: "GET",
      path: "/v1beta/{resource}:getIamPolicy",
      operationId: "metastore.projects.locations.services.databases.tables.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy(parsed.resource, {
            query: {
              ...(parsed.requestedPolicyVersion === undefined
                ? {}
                : { "options.requestedPolicyVersion": parsed.requestedPolicyVersion }),
            },
          })
        ),
    },
    {
      name: "remove_iam_policy",
      description: "Remove the attached IAM policies for a metadata resource.",
      method: "POST",
      path: "/v1beta/{resource}:removeIamPolicy",
      operationId: "metastore.projects.locations.services.removeIamPolicy",
      inputSchema: removeIamPolicySchema,
      handler: (input) =>
        run(removeIamPolicySchema, input, async (parsed) =>
          client.removeIamPolicy(parsed.resource, {
            ...(parsed.asynchronous === undefined ? {} : { asynchronous: parsed.asynchronous }),
          })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Set the access control policy on a metadata resource, replacing any existing policy.",
      method: "POST",
      path: "/v1beta/{resource}:setIamPolicy",
      operationId: "metastore.projects.locations.services.databases.tables.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(parsed.resource, {
            policy: parsed.policy as Policy,
            ...(parsed.updateMask === undefined ? {} : { updateMask: parsed.updateMask }),
          })
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Return the permissions the caller has on a metadata resource.",
      method: "POST",
      path: "/v1beta/{resource}:testIamPermissions",
      operationId: "metastore.projects.locations.services.databases.tables.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) =>
          client.testIamPermissions(parsed.resource, { permissions: parsed.permissions })
        ),
    },
    {
      name: "alter_location",
      description: "Alter the location of a metadata resource (database, table or partition).",
      method: "POST",
      path: "/v1beta/{service}:alterLocation",
      operationId: "metastore.projects.locations.services.alterLocation",
      inputSchema: alterLocationSchema,
      handler: (input) =>
        run(alterLocationSchema, input, async (parsed) =>
          client.alterLocation(parsed.service, {
            resourceName: parsed.resourceName,
            locationUri: parsed.locationUri,
          })
        ),
    },
    {
      name: "alter_table_properties",
      description: "Alter metadata table properties.",
      method: "POST",
      path: "/v1beta/{service}:alterTableProperties",
      operationId: "metastore.projects.locations.services.alterTableProperties",
      inputSchema: alterTablePropertiesSchema,
      handler: (input) =>
        run(alterTablePropertiesSchema, input, async (parsed) =>
          client.alterTableProperties(parsed.service, {
            tableName: parsed.tableName,
            ...(parsed.updateMask === undefined ? {} : { updateMask: parsed.updateMask }),
            ...(parsed.properties === undefined ? {} : { properties: parsed.properties }),
          })
        ),
    },
    {
      name: "export_metadata",
      description: "Export metadata from a metastore service.",
      method: "POST",
      path: "/v1beta/{service}:exportMetadata",
      operationId: "metastore.projects.locations.services.exportMetadata",
      inputSchema: exportMetadataSchema,
      handler: (input) =>
        run(exportMetadataSchema, input, async (parsed) =>
          client.exportMetadata(parsed.service, {
            destinationGcsFolder: parsed.destinationGcsFolder,
            ...(parsed.databaseDumpType === undefined
              ? {}
              : { databaseDumpType: parsed.databaseDumpType }),
            ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
          })
        ),
    },
    {
      name: "move_table_to_database",
      description: "Move a table to another database.",
      method: "POST",
      path: "/v1beta/{service}:moveTableToDatabase",
      operationId: "metastore.projects.locations.services.moveTableToDatabase",
      inputSchema: moveTableToDatabaseSchema,
      handler: (input) =>
        run(moveTableToDatabaseSchema, input, async (parsed) =>
          client.moveTableToDatabase(parsed.service, {
            tableName: parsed.tableName,
            dbName: parsed.dbName,
            destinationDbName: parsed.destinationDbName,
          })
        ),
    },
    {
      name: "query_metadata",
      description: "Run a read-only SQL query against the metadata database.",
      method: "POST",
      path: "/v1beta/{service}:queryMetadata",
      operationId: "metastore.projects.locations.services.queryMetadata",
      inputSchema: queryMetadataSchema,
      handler: (input) =>
        run(queryMetadataSchema, input, async (parsed) =>
          client.queryMetadata(parsed.service, { query: parsed.query })
        ),
    },
    {
      name: "restore_service",
      description: "Restore a metastore service from a backup.",
      method: "POST",
      path: "/v1beta/{service}:restore",
      operationId: "metastore.projects.locations.services.restore",
      inputSchema: restoreSchema,
      handler: (input) =>
        run(restoreSchema, input, async (parsed) =>
          client.restoreService(parsed.service, {
            ...(parsed.backup === undefined ? {} : { backup: parsed.backup }),
            ...(parsed.backupLocation === undefined ? {} : { backupLocation: parsed.backupLocation }),
            ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
            ...(parsed.restoreType === undefined ? {} : { restoreType: parsed.restoreType }),
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataprocMetastoreClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataprocMetastoreClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataprocMetastoreClient());

export type { ClientOptions, Policy };
