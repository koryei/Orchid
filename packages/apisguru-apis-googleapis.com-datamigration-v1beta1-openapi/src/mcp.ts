/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Database Migration API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DataMigrationClient}.
 */
import { z } from "zod";
import { DataMigrationClient } from "./client";

/** A single MCP tool exposing one Database Migration API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DataMigrationClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DataMigrationClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: DataMigrationClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Google Cloud resource name, e.g. `projects/p/locations/us-central1`. */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9_./:@+-]+$/, "must be a plain Google Cloud resource name")
  .describe("Google Cloud resource name (projects/{project}/locations/{location}/...)");

const pageSize = z.number().int().positive().max(1000).optional().describe("Maximum number of results to return");
const pageToken = z.string().min(1).optional().describe("Page token from a previous response");
const filter = z.string().optional().describe("Filter expression in AIP-160 syntax");
const orderBy = z.string().optional().describe("Sort order, e.g. `name desc`");
const requestId = z.string().min(1).max(40).optional().describe("Idempotency key (UUID recommended)");
const updateMask = z.string().min(1).optional().describe("Comma separated field mask of fields to overwrite");

const labels = z.record(z.string(), z.string()).describe("Resource labels");

const databaseType = z
  .object({
    engine: z.enum(["DATABASE_ENGINE_UNSPECIFIED", "MYSQL"]).optional(),
    provider: z.enum(["DATABASE_PROVIDER_UNSPECIFIED", "CLOUDSQL", "RDS"]).optional(),
  })
  .strict();

const migrationJobSchema = z
  .object({
    destination: z.string().optional(),
    destinationDatabase: databaseType.optional(),
    displayName: z.string().optional(),
    dumpPath: z.string().optional(),
    labels: labels.optional(),
    name: z.string().optional(),
    source: z.string().optional(),
    sourceDatabase: databaseType.optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "ONE_TIME", "CONTINUOUS"]).optional(),
    reverseSshConnectivity: z
      .object({
        vm: z.string().optional(),
        vmIp: z.string().optional(),
        vmPort: z.number().int().optional(),
        vpc: z.string().optional(),
      })
      .strict()
      .optional(),
    staticIpConnectivity: z.object({}).strict().optional(),
    vpcPeeringConnectivity: z.object({ vpc: z.string().optional() }).strict().optional(),
    state: z
      .enum([
        "STATE_UNSPECIFIED",
        "MAINTENANCE",
        "DRAFT",
        "CREATING",
        "NOT_STARTED",
        "RUNNING",
        "FAILED",
        "COMPLETED",
        "DELETING",
        "STOPPING",
        "STOPPED",
        "DELETED",
        "UPDATING",
        "STARTING",
        "RESTARTING",
        "RESUMING",
      ])
      .optional(),
  })
  .strict();

const connectionProfileSchema = z
  .object({
    displayName: z.string().optional(),
    name: z.string().optional(),
    labels: labels.optional(),
    provider: z.enum(["DATABASE_PROVIDER_UNSPECIFIED", "CLOUDSQL", "RDS"]).optional(),
    mysql: z
      .object({
        cloudSqlId: z.string().optional(),
        host: z.string().optional(),
        password: z.string().optional(),
        port: z.number().int().optional(),
        username: z.string().optional(),
        ssl: z
          .object({
            caCertificate: z.string().optional(),
            clientCertificate: z.string().optional(),
            clientKey: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    cloudsql: z
      .object({
        settings: z
          .object({
            tier: z.string().optional(),
            zone: z.string().optional(),
            databaseVersion: z
              .enum(["SQL_DATABASE_VERSION_UNSPECIFIED", "MYSQL_5_6", "MYSQL_5_7", "MYSQL_8_0"])
              .optional(),
            rootPassword: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const iamPolicySchema = z
  .object({
    bindings: z
      .array(
        z
          .object({
            role: z.string().min(1),
            members: z.array(z.string().min(1)),
            condition: z
              .object({
                title: z.string().optional(),
                description: z.string().optional(),
                expression: z.string().optional(),
                location: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const emptyBody = z.object({}).strict().optional();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "generate_ssh_script",
    description: "Generates a SSH configuration script to set up reverse SSH connectivity for a migration job.",
    method: "POST",
    path: "/v1beta1/{migrationJob}:generateSshScript",
    inputSchema: z
      .object({
        migrationJob: resourceName,
        body: z
          .object({
            vm: z.string().optional(),
            vmPort: z.number().int().optional(),
            vmCreationConfig: z
              .object({
                subnet: z.string().optional(),
                vmMachineType: z.string().optional(),
                vmZone: z.string().optional(),
              })
              .strict()
              .optional(),
            vmSelectionConfig: z.object({ vmZone: z.string().optional() }).strict().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.generateSshScript(input.migrationJob, input.body),
  }),
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation handle without cancelling the underlying work.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        force: z.boolean().optional().describe("Force deletion of dependent resources"),
        requestId,
      })
      .strict(),
    handler: (input, client) => client.deleteOperation(input.name, { force: input.force, requestId: input.requestId }),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running Database Migration operation.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "patch_migration_job",
    description: "Updates the parameters of a single migration job.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName, body: migrationJobSchema, requestId, updateMask }).strict(),
    handler: (input, client) =>
      client.patchMigrationJob(input.name, input.body, { requestId: input.requestId, updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the locations supported by the Database Migration API.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listLocations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match a filter under a parent resource.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listOperations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body),
  }),
  defineTool({
    name: "promote_migration_job",
    description: "Promotes a migration job, stopping replication and making the destination standalone.",
    method: "POST",
    path: "/v1beta1/{name}:promote",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.promoteMigrationJob(input.name, input.body),
  }),
  defineTool({
    name: "restart_migration_job",
    description: "Restarts a stopped or failed migration job from scratch.",
    method: "POST",
    path: "/v1beta1/{name}:restart",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.restartMigrationJob(input.name, input.body),
  }),
  defineTool({
    name: "resume_migration_job",
    description: "Resumes a migration job that was stopped during the CDC phase.",
    method: "POST",
    path: "/v1beta1/{name}:resume",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.resumeMigrationJob(input.name, input.body),
  }),
  defineTool({
    name: "start_migration_job",
    description: "Starts an already created migration job.",
    method: "POST",
    path: "/v1beta1/{name}:start",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.startMigrationJob(input.name, input.body),
  }),
  defineTool({
    name: "stop_migration_job",
    description: "Stops a running migration job.",
    method: "POST",
    path: "/v1beta1/{name}:stop",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.stopMigrationJob(input.name, input.body),
  }),
  defineTool({
    name: "verify_migration_job",
    description: "Verifies a migration job, checking connectivity and configuration prerequisites.",
    method: "POST",
    path: "/v1beta1/{name}:verify",
    inputSchema: z.object({ name: resourceName, body: emptyBody }).strict(),
    handler: (input, client) => client.verifyMigrationJob(input.name, input.body),
  }),
  defineTool({
    name: "list_connection_profiles",
    description: "Retrieves all connection profiles in a given project and location.",
    method: "GET",
    path: "/v1beta1/{parent}/connectionProfiles",
    inputSchema: z.object({ parent: resourceName, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listConnectionProfiles(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_connection_profile",
    description: "Creates a connection profile in a given project and location.",
    method: "POST",
    path: "/v1beta1/{parent}/connectionProfiles",
    inputSchema: z
      .object({
        parent: resourceName,
        body: connectionProfileSchema,
        connectionProfileId: z.string().min(1).optional().describe("Identifier of the new connection profile"),
        requestId,
      })
      .strict(),
    handler: (input, client) =>
      client.createConnectionProfile(input.parent, input.body, {
        connectionProfileId: input.connectionProfileId,
        requestId: input.requestId,
      }),
  }),
  defineTool({
    name: "list_migration_jobs",
    description: "Lists migration jobs in a given project and location.",
    method: "GET",
    path: "/v1beta1/{parent}/migrationJobs",
    inputSchema: z.object({ parent: resourceName, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listMigrationJobs(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_migration_job",
    description: "Creates a migration job in a given project and location.",
    method: "POST",
    path: "/v1beta1/{parent}/migrationJobs",
    inputSchema: z
      .object({
        parent: resourceName,
        body: migrationJobSchema,
        migrationJobId: z.string().min(1).optional().describe("Identifier of the new migration job"),
        requestId,
      })
      .strict(),
    handler: (input, client) =>
      client.createMigrationJob(input.parent, input.body, { migrationJobId: input.migrationJobId, requestId: input.requestId }),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a migration job resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z
          .union([z.literal(0), z.literal(1), z.literal(3)])
          .optional()
          .describe("IAM policy format version (0, 1 or 3)"),
      })
      .strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, { "options.requestedPolicyVersion": input["options.requestedPolicyVersion"] }),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a migration job resource, replacing the existing one.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z.object({ policy: iamPolicySchema.optional(), updateMask: z.string().optional() }).strict(),
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions the caller has on a migration job resource.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z.object({ permissions: z.array(z.string().min(1)).optional() }).strict(),
      })
      .strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DataMigrationClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
