/**
 * Hardened MCP layer: bounded Zod schemas plus handlers that validate their
 * input against prototype pollution, nesting/oversize denial of service,
 * traversal and header injection, and that never echo credentials in errors.
 */
import { z } from "zod";
import { HardenedOrchidClient } from "./secure-client";
import { assertSafeJson, redactSecrets } from "./security";

/** Text content block returned by a hardened MCP tool handler. */
export interface SecureMcpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by a hardened MCP tool handler. */
export interface SecureMcpToolResult {
  readonly content: readonly SecureMcpTextContent[];
  readonly isError?: boolean;
}

/** A hardened semantic MCP tool bound to one OpenAPI operation. */
export interface SecureMcpTool {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<SecureMcpToolResult>;
}

/** Hardened MCP server exposing every operation through validated tools. */
export interface SecureMcpServer {
  readonly name: string;
  readonly tools: readonly SecureMcpTool[];
  callTool(name: string, input: unknown): Promise<SecureMcpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger-hardened";

const MAX_NAME = 256;

const boundedName = (description: string): z.ZodString =>
  z.string().min(1).max(MAX_NAME).describe(description);

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription Id in which migrate project was created.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Azure Resource Group that migrate project is part of.");

const headerValueSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\x20-\x7e]+$/)
  .describe("Header value: printable ASCII only, no CRLF.");

const projectFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  migrateProjectName: boundedName("Name of the Azure Migrate project."),
  apiVersion: headerValueSchema.optional(),
  acceptLanguage: headerValueSchema.optional(),
};

const pageFields = {
  continuationToken: z.string().max(2_048).optional(),
  pageSize: z.number().int().min(1).max(1_000).optional(),
};

const namedParamSchemas: Readonly<Record<string, z.ZodString>> = {
  solutionName: boundedName("Unique name of a migration solution within a migrate project."),
  databaseInstanceName: boundedName("Unique name of a database instance in Azure migration hub."),
  databaseName: boundedName("Unique name of a database in Azure migration hub."),
  machineName: boundedName("Unique name of a machine in Azure migration hub."),
  eventName: boundedName("Unique name of an event within a migrate project."),
};

const toolNameSchema = z
  .enum([
    "ServerDiscovery",
    "ServerAssessment",
    "ServerMigration",
    "Cloudamize",
    "Turbonomic",
    "Zerto",
    "CorentTech",
    "ServerAssessmentV1",
    "ServerMigration_Replication",
    "Carbonite",
    "DataMigrationAssistant",
    "DatabaseMigrationService",
  ])
  .describe("Name of a migration tool known to the migrate project.");

const summaryValue = z.union([z.string().max(1_024), z.number().int()]);

const projectBodySchema = z
  .object({
    eTag: z.string().max(256).optional(),
    location: z.string().max(256).optional(),
    tags: z.record(summaryValue).optional(),
    properties: z
      .object({
        provisioningState: z
          .enum(["Accepted", "Creating", "Deleting", "Failed", "Moving", "Succeeded"])
          .optional(),
        registeredTools: z.array(toolNameSchema).max(64).optional(),
        summary: z.record(z.object({ extendedSummary: z.record(summaryValue).optional() }).strict())
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const solutionBodySchema = z
  .object({
    etag: z.string().max(256).optional(),
    properties: z
      .object({
        cleanupState: z.enum(["None", "Started", "InProgress", "Completed", "Failed"]).optional(),
        details: z
          .object({
            assessmentCount: z.number().int().optional(),
            extendedDetails: z.record(summaryValue).optional(),
            groupCount: z.number().int().optional(),
          })
          .strict()
          .optional(),
        goal: z.enum(["Servers", "Databases"]).optional(),
        purpose: z.enum(["Discovery", "Assessment", "Migration"]).optional(),
        status: z.enum(["Inactive", "Active"]).optional(),
        tool: toolNameSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const refreshSummaryBodySchema = z
  .object({ goal: z.enum(["Servers", "Databases"]).optional() })
  .strict();

const registerToolBodySchema = z.object({ tool: toolNameSchema.optional() }).strict();

/** One row of the hardened tool table. */
interface SecureToolRow {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly scoped: boolean;
  readonly params?: readonly string[];
  readonly page?: boolean;
  readonly body?: z.ZodTypeAny;
}

const ROWS: readonly SecureToolRow[] = [
  {
    name: "operations_list",
    description: "Lists the REST API operations supported by the Microsoft.Migrate provider.",
    operationId: "Operations_List",
    scoped: false,
  },
  {
    name: "migrate_projects_delete",
    description: "Deletes a migrate project.",
    operationId: "MigrateProjects_DeleteMigrateProject",
    scoped: true,
  },
  {
    name: "migrate_projects_get",
    description: "Gets a migrate project.",
    operationId: "MigrateProjects_GetMigrateProject",
    scoped: true,
  },
  {
    name: "migrate_projects_patch",
    description: "Partially updates a migrate project.",
    operationId: "MigrateProjects_PatchMigrateProject",
    scoped: true,
    body: projectBodySchema,
  },
  {
    name: "migrate_projects_put",
    description: "Creates or updates a migrate project.",
    operationId: "MigrateProjects_PutMigrateProject",
    scoped: true,
    body: projectBodySchema,
  },
  {
    name: "database_instances_enumerate",
    description: "Lists database instances in the migrate project.",
    operationId: "DatabaseInstances_EnumerateDatabaseInstances",
    scoped: true,
    page: true,
  },
  {
    name: "database_instances_get",
    description: "Gets one database instance by name.",
    operationId: "DatabaseInstances_GetDatabaseInstance",
    scoped: true,
    params: ["databaseInstanceName"],
  },
  {
    name: "databases_enumerate",
    description: "Lists databases in the migrate project.",
    operationId: "Databases_EnumerateDatabases",
    scoped: true,
    page: true,
  },
  {
    name: "databases_get",
    description: "Gets one database by name.",
    operationId: "Databases_GetDatabase",
    scoped: true,
    params: ["databaseName"],
  },
  {
    name: "machines_enumerate",
    description: "Lists machines discovered in the migrate project.",
    operationId: "Machines_EnumerateMachines",
    scoped: true,
    page: true,
  },
  {
    name: "machines_get",
    description: "Gets one machine by name.",
    operationId: "Machines_GetMachine",
    scoped: true,
    params: ["machineName"],
  },
  {
    name: "events_enumerate",
    description: "Lists migrate events reported in the migrate project.",
    operationId: "Events_EnumerateEvents",
    scoped: true,
    page: true,
  },
  {
    name: "events_delete",
    description: "Deletes a migrate event.",
    operationId: "Events_DeleteEvent",
    scoped: true,
    params: ["eventName"],
  },
  {
    name: "events_get",
    description: "Gets one migrate event by name.",
    operationId: "Events_GetEvent",
    scoped: true,
    params: ["eventName"],
  },
  {
    name: "migrate_projects_refresh_summary",
    description: "Refreshes the summary of the migrate project.",
    operationId: "MigrateProjects_RefreshMigrateProjectSummary",
    scoped: true,
    body: refreshSummaryBodySchema,
  },
  {
    name: "migrate_projects_register_tool",
    description: "Registers a migration tool with the migrate project.",
    operationId: "MigrateProjects_RegisterTool",
    scoped: true,
    body: registerToolBodySchema,
  },
  {
    name: "solutions_enumerate",
    description: "Lists solutions registered in the migrate project.",
    operationId: "Solutions_EnumerateSolutions",
    scoped: true,
  },
  {
    name: "solutions_delete",
    description: "Deletes a solution from the migrate project.",
    operationId: "Solutions_DeleteSolution",
    scoped: true,
    params: ["solutionName"],
  },
  {
    name: "solutions_get",
    description: "Gets one solution by name.",
    operationId: "Solutions_GetSolution",
    scoped: true,
    params: ["solutionName"],
  },
  {
    name: "solutions_patch",
    description: "Partially updates a solution.",
    operationId: "Solutions_PatchSolution",
    scoped: true,
    params: ["solutionName"],
    body: solutionBodySchema,
  },
  {
    name: "solutions_put",
    description: "Creates or updates a solution.",
    operationId: "Solutions_PutSolution",
    scoped: true,
    params: ["solutionName"],
    body: solutionBodySchema,
  },
  {
    name: "solutions_cleanup_data",
    description: "Cleans up data owned by a solution.",
    operationId: "Solutions_CleanupSolutionData",
    scoped: true,
    params: ["solutionName"],
  },
  {
    name: "solutions_get_config",
    description: "Gets the configuration of a solution.",
    operationId: "Solutions_GetConfig",
    scoped: true,
    params: ["solutionName"],
  },
];

/** Builds the bounded, strict schema for one row from its path parameters. */
export function buildSecureSchema(row: SecureToolRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    apiVersion: headerValueSchema.optional(),
    acceptLanguage: headerValueSchema.optional(),
  };
  if (row.scoped) {
    Object.assign(shape, projectFields);
  }
  if (row.page === true) {
    Object.assign(shape, pageFields);
  }
  for (const param of row.params ?? []) {
    const schema = namedParamSchemas[param];
    if (schema !== undefined) {
      shape[param] = schema;
    }
  }
  if (row.body !== undefined) {
    shape.body = row.body;
  }
  return z.object(shape).strict();
}

/** Numeric HTTP status carried by an SDK error, when there is one. */
function statusOf(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number" && Number.isFinite(status)) {
      return status;
    }
  }
  return undefined;
}

/** Formats an error without ever echoing a credential. */
function errorResult(error: unknown): SecureMcpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = statusOf(error);
  const text = status === undefined ? message : `${status}: ${message}`;
  return { content: [{ type: "text", text }], isError: true };
}

function textResult(data: unknown): SecureMcpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Validates the payload, then the schema, then runs the operation. */
async function execute(
  client: HardenedOrchidClient,
  schema: z.ZodTypeAny,
  operationId: string,
  input: unknown
): Promise<SecureMcpToolResult> {
  try {
    assertSafeJson(input);
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      return { content: [{ type: "text", text: `Invalid input: ${issues}` }], isError: true };
    }
    const record: Record<string, unknown> = parsed.data;
    return textResult(await client.invoke(operationId, record));
  } catch (error) {
    return errorResult(error);
  }
}

/** Builds the hardened tool catalogue over a hardened client. */
export function createSecureTools(client: HardenedOrchidClient): readonly SecureMcpTool[] {
  return ROWS.map((row) => {
    const schema = buildSecureSchema(row);
    return {
      name: row.name,
      description: row.description,
      operationId: row.operationId,
      inputSchema: schema,
      handler: (input: unknown) => execute(client, schema, row.operationId, input),
    };
  });
}

/** Builds the hardened MCP server over a hardened client. */
export function createSecureServer(client: HardenedOrchidClient): SecureMcpServer {
  const tools = createSecureTools(client);
  return {
    name: SERVER_NAME,
    tools,
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (tool === undefined) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
