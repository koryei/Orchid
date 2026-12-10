import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Database,
  type DatabaseCollection,
  type DatabaseInstance,
  type DatabaseInstanceCollection,
  type EventCollection,
  type Machine,
  type MachineCollection,
  type MigrateEvent,
  type MigrateProject,
  type OperationResultList,
  type RefreshSummaryResult,
  type RegistrationResult,
  type Solution,
  type SolutionConfig,
  type SolutionsCollection,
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

/** Semantic MCP server exposing every operation of the Azure Migrate Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PROJECT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}";
const OPERATIONS_PATH = "/providers/Microsoft.Migrate/operations";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription Id in which migrate project was created.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Azure Resource Group that migrate project is part of.");

const migrateProjectNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of the Azure Migrate project.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-09-01-preview).");

const acceptLanguageSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Accept-Language header used by the service to localise responses.");

const continuationTokenSchema = z
  .string()
  .optional()
  .describe("The continuation token returned by a previous page.");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("The number of items to be returned in a single page (honored only below 100).");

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

const solutionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of a migration solution within a migrate project.");

const databaseInstanceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of a database instance in Azure migration hub.");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of a database in Azure migration hub.");

const machineNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of a machine in Azure migration hub.");

const eventNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of an event within a migrate project.");

const summarySchema = z
  .object({
    extendedSummary: z.record(z.string()).optional().describe("Extended summary key/value pairs."),
    instanceType: z.string().optional().describe("The summary instance type discriminator."),
    lastSummaryRefreshedTime: z.string().optional().describe("When the summary was last refreshed."),
    refreshSummaryState: z.enum(["Started", "InProgress", "Completed", "Failed"]).optional(),
    assessedCount: z.number().int().optional(),
    discoveredCount: z.number().int().optional(),
    migratedCount: z.number().int().optional(),
    replicatingCount: z.number().int().optional(),
    testMigratedCount: z.number().int().optional(),
    databasesAssessedCount: z.number().int().optional(),
    databaseInstancesAssessedCount: z.number().int().optional(),
    migrationReadyCount: z.number().int().optional(),
  })
  .strict()
  .describe("Summary of a migrate project dimension.");

const migrateProjectBodySchema = z
  .object({
    eTag: z.string().optional().describe("ETag used for concurrency control."),
    location: z.string().optional().describe("Azure location in which the migrate project is created."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z
      .object({
        provisioningState: z
          .enum(["Accepted", "Creating", "Deleting", "Failed", "Moving", "Succeeded"])
          .optional()
          .describe("Provisioning state of the migrate project."),
        registeredTools: z.array(toolNameSchema).optional().describe("Tools registered with the project."),
        summary: z.record(summarySchema).optional().describe("Summary per goal, keyed by goal name."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Body with migrate project details.");

const solutionBodySchema = z
  .object({
    etag: z.string().optional().describe("ETag used for optimistic concurrency control."),
    properties: z
      .object({
        cleanupState: z.enum(["None", "Started", "InProgress", "Completed", "Failed"]).optional(),
        details: z
          .object({
            assessmentCount: z.number().int().optional(),
            extendedDetails: z.record(z.string()).optional(),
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
  .strict()
  .describe("The input for the solution.");

const refreshSummaryBodySchema = z
  .object({
    goal: z.enum(["Servers", "Databases"]).optional().describe("The goal whose summary is refreshed."),
  })
  .strict()
  .describe("The goal input which needs to be refreshed.");

const registerToolBodySchema = z
  .object({
    tool: toolNameSchema.optional().describe("The tool to be registered."),
  })
  .strict()
  .describe("Input containing the name of the tool to be registered.");

const projectFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  migrateProjectName: migrateProjectNameSchema,
  apiVersion: apiVersionSchema,
  acceptLanguage: acceptLanguageSchema,
};

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const projectSchema = z.object(projectFields).strict();

const projectPageSchema = z
  .object({
    ...projectFields,
    continuationToken: continuationTokenSchema,
    pageSize: pageSizeSchema,
  })
  .strict();

const projectWithBody = <Body extends z.ZodTypeAny>(body: Body) =>
  z
    .object({
      ...projectFields,
      body,
    })
    .strict();

const solutionParamsSchema = z
  .object({
    ...projectFields,
    solutionName: solutionNameSchema,
  })
  .strict();

const solutionWithBodySchema = z
  .object({
    ...projectFields,
    solutionName: solutionNameSchema,
    body: solutionBodySchema,
  })
  .strict();

const databaseInstanceParamsSchema = z
  .object({
    ...projectFields,
    databaseInstanceName: databaseInstanceNameSchema,
  })
  .strict();

const databaseParamsSchema = z
  .object({
    ...projectFields,
    databaseName: databaseNameSchema,
  })
  .strict();

const machineParamsSchema = z
  .object({
    ...projectFields,
    machineName: machineNameSchema,
  })
  .strict();

const eventParamsSchema = z
  .object({
    ...projectFields,
    eventName: eventNameSchema,
  })
  .strict();

const migrateProjectPatchSchema = projectWithBody(migrateProjectBodySchema);
const migrateProjectPutSchema = projectWithBody(migrateProjectBodySchema);
const refreshSummarySchema = projectWithBody(refreshSummaryBodySchema);
const registerToolSchema = projectWithBody(registerToolBodySchema);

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

interface ProjectScope {
  subscriptionId: string;
  resourceGroupName: string;
  migrateProjectName: string;
}

function projectScope(input: ProjectScope): ProjectScope {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    migrateProjectName: input.migrateProjectName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Lists the REST API operations supported by the Microsoft.Migrate provider (${OPERATIONS_PATH}).`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationResultList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "migrate_projects_delete",
      description: "Deletes the migrate project. Deleting a non-existent project is a no-operation.",
      method: "DELETE",
      path: PROJECT_BASE,
      operationId: "MigrateProjects_DeleteMigrateProject",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<void> =>
          client.migrateProjectsDelete(projectScope(parsed), {
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "migrate_projects_get",
      description: "Gets the details of a migrate project, including its summary and registered tools.",
      method: "GET",
      path: PROJECT_BASE,
      operationId: "MigrateProjects_GetMigrateProject",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<MigrateProject> =>
          client.migrateProjectsGet(projectScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "migrate_projects_patch",
      description: "Partially updates a migrate project, for example only its tags.",
      method: "PATCH",
      path: PROJECT_BASE,
      operationId: "MigrateProjects_PatchMigrateProject",
      inputSchema: migrateProjectPatchSchema,
      handler: (input) =>
        run(migrateProjectPatchSchema, input, async (parsed): Promise<MigrateProject> =>
          client.migrateProjectsPatch(projectScope(parsed), parsed.body, {
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "migrate_projects_put",
      description: "Creates or updates a migrate project with the supplied details.",
      method: "PUT",
      path: PROJECT_BASE,
      operationId: "MigrateProjects_PutMigrateProject",
      inputSchema: migrateProjectPutSchema,
      handler: (input) =>
        run(migrateProjectPutSchema, input, async (parsed): Promise<MigrateProject> =>
          client.migrateProjectsPut(projectScope(parsed), parsed.body, {
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "database_instances_enumerate",
      description: "Gets a paginated list of database instances in the migrate project.",
      method: "GET",
      path: `${PROJECT_BASE}/databaseInstances`,
      operationId: "DatabaseInstances_EnumerateDatabaseInstances",
      inputSchema: projectPageSchema,
      handler: (input) =>
        run(projectPageSchema, input, async (parsed): Promise<DatabaseInstanceCollection> =>
          client.databaseInstancesEnumerate(projectScope(parsed), {
            continuationToken: parsed.continuationToken,
            pageSize: parsed.pageSize,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "database_instances_get",
      description: "Gets a single database instance in the migrate project by name.",
      method: "GET",
      path: `${PROJECT_BASE}/databaseInstances/{databaseInstanceName}`,
      operationId: "DatabaseInstances_GetDatabaseInstance",
      inputSchema: databaseInstanceParamsSchema,
      handler: (input) =>
        run(databaseInstanceParamsSchema, input, async (parsed): Promise<DatabaseInstance> =>
          client.databaseInstancesGet(
            { ...projectScope(parsed), databaseInstanceName: parsed.databaseInstanceName },
            { apiVersion: parsed.apiVersion, acceptLanguage: parsed.acceptLanguage }
          )
        ),
    },
    {
      name: "databases_enumerate",
      description: "Gets a paginated list of databases in the migrate project.",
      method: "GET",
      path: `${PROJECT_BASE}/databases`,
      operationId: "Databases_EnumerateDatabases",
      inputSchema: projectPageSchema,
      handler: (input) =>
        run(projectPageSchema, input, async (parsed): Promise<DatabaseCollection> =>
          client.databasesEnumerate(projectScope(parsed), {
            continuationToken: parsed.continuationToken,
            pageSize: parsed.pageSize,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "databases_get",
      description: "Gets a single database in the migrate project by name.",
      method: "GET",
      path: `${PROJECT_BASE}/databases/{databaseName}`,
      operationId: "Databases_GetDatabase",
      inputSchema: databaseParamsSchema,
      handler: (input) =>
        run(databaseParamsSchema, input, async (parsed): Promise<Database> =>
          client.databasesGet(
            { ...projectScope(parsed), databaseName: parsed.databaseName },
            { apiVersion: parsed.apiVersion, acceptLanguage: parsed.acceptLanguage }
          )
        ),
    },
    {
      name: "machines_enumerate",
      description: "Gets a paginated list of machines discovered in the migrate project.",
      method: "GET",
      path: `${PROJECT_BASE}/machines`,
      operationId: "Machines_EnumerateMachines",
      inputSchema: projectPageSchema,
      handler: (input) =>
        run(projectPageSchema, input, async (parsed): Promise<MachineCollection> =>
          client.machinesEnumerate(projectScope(parsed), {
            continuationToken: parsed.continuationToken,
            pageSize: parsed.pageSize,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machines_get",
      description: "Gets a single machine in the migrate project by name.",
      method: "GET",
      path: `${PROJECT_BASE}/machines/{machineName}`,
      operationId: "Machines_GetMachine",
      inputSchema: machineParamsSchema,
      handler: (input) =>
        run(machineParamsSchema, input, async (parsed): Promise<Machine> =>
          client.machinesGet(
            { ...projectScope(parsed), machineName: parsed.machineName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "events_enumerate",
      description: "Gets a paginated list of migrate events reported in the migrate project.",
      method: "GET",
      path: `${PROJECT_BASE}/migrateEvents`,
      operationId: "Events_EnumerateEvents",
      inputSchema: projectPageSchema,
      handler: (input) =>
        run(projectPageSchema, input, async (parsed): Promise<EventCollection> =>
          client.eventsEnumerate(projectScope(parsed), {
            continuationToken: parsed.continuationToken,
            pageSize: parsed.pageSize,
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "events_delete",
      description: "Deletes a migrate event. Deleting a non-existent event is a no-operation.",
      method: "DELETE",
      path: `${PROJECT_BASE}/migrateEvents/{eventName}`,
      operationId: "Events_DeleteEvent",
      inputSchema: eventParamsSchema,
      handler: (input) =>
        run(eventParamsSchema, input, async (parsed): Promise<void> =>
          client.eventsDelete({ ...projectScope(parsed), eventName: parsed.eventName }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "events_get",
      description: "Gets a single migrate event in the migrate project by name.",
      method: "GET",
      path: `${PROJECT_BASE}/migrateEvents/{eventName}`,
      operationId: "Events_GetEvent",
      inputSchema: eventParamsSchema,
      handler: (input) =>
        run(eventParamsSchema, input, async (parsed): Promise<MigrateEvent> =>
          client.eventsGet({ ...projectScope(parsed), eventName: parsed.eventName }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "migrate_projects_refresh_summary",
      description: "Refreshes the summary of the migrate project for the requested goal.",
      method: "POST",
      path: `${PROJECT_BASE}/refreshSummary`,
      operationId: "MigrateProjects_RefreshMigrateProjectSummary",
      inputSchema: refreshSummarySchema,
      handler: (input) =>
        run(refreshSummarySchema, input, async (parsed): Promise<RefreshSummaryResult> =>
          client.migrateProjectsRefreshSummary(projectScope(parsed), parsed.body, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "migrate_projects_register_tool",
      description: "Registers a migration tool with the migrate project.",
      method: "POST",
      path: `${PROJECT_BASE}/registerTool`,
      operationId: "MigrateProjects_RegisterTool",
      inputSchema: registerToolSchema,
      handler: (input) =>
        run(registerToolSchema, input, async (parsed): Promise<RegistrationResult> =>
          client.migrateProjectsRegisterTool(projectScope(parsed), parsed.body, {
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "solutions_enumerate",
      description: "Gets the list of solutions registered in the migrate project.",
      method: "GET",
      path: `${PROJECT_BASE}/solutions`,
      operationId: "Solutions_EnumerateSolutions",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<SolutionsCollection> =>
          client.solutionsEnumerate(projectScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "solutions_delete",
      description: "Deletes a solution from the migrate project. Deleting a non-existent solution is a no-operation.",
      method: "DELETE",
      path: `${PROJECT_BASE}/solutions/{solutionName}`,
      operationId: "Solutions_DeleteSolution",
      inputSchema: solutionParamsSchema,
      handler: (input) =>
        run(solutionParamsSchema, input, async (parsed): Promise<void> =>
          client.solutionsDelete({ ...projectScope(parsed), solutionName: parsed.solutionName }, {
            apiVersion: parsed.apiVersion,
            acceptLanguage: parsed.acceptLanguage,
          })
        ),
    },
    {
      name: "solutions_get",
      description: "Gets a single solution in the migrate project by name.",
      method: "GET",
      path: `${PROJECT_BASE}/solutions/{solutionName}`,
      operationId: "Solutions_GetSolution",
      inputSchema: solutionParamsSchema,
      handler: (input) =>
        run(solutionParamsSchema, input, async (parsed): Promise<Solution> =>
          client.solutionsGet({ ...projectScope(parsed), solutionName: parsed.solutionName }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_patch",
      description: "Partially updates a solution, for example only its tags or status.",
      method: "PATCH",
      path: `${PROJECT_BASE}/solutions/{solutionName}`,
      operationId: "Solutions_PatchSolution",
      inputSchema: solutionWithBodySchema,
      handler: (input) =>
        run(solutionWithBodySchema, input, async (parsed): Promise<Solution> =>
          client.solutionsPatch({ ...projectScope(parsed), solutionName: parsed.solutionName }, parsed.body, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_put",
      description: "Creates or updates a solution in the migrate project.",
      method: "PUT",
      path: `${PROJECT_BASE}/solutions/{solutionName}`,
      operationId: "Solutions_PutSolution",
      inputSchema: solutionWithBodySchema,
      handler: (input) =>
        run(solutionWithBodySchema, input, async (parsed): Promise<Solution> =>
          client.solutionsPut({ ...projectScope(parsed), solutionName: parsed.solutionName }, parsed.body, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_cleanup_data",
      description: "Cleans up the data owned by a solution in the migrate project.",
      method: "POST",
      path: `${PROJECT_BASE}/solutions/{solutionName}/cleanupData`,
      operationId: "Solutions_CleanupSolutionData",
      inputSchema: solutionParamsSchema,
      handler: (input) =>
        run(solutionParamsSchema, input, async (parsed): Promise<void> =>
          client.solutionsCleanupData({ ...projectScope(parsed), solutionName: parsed.solutionName }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "solutions_get_config",
      description: "Gets the configuration (including the publisher SAS URI) for a solution in the migrate project.",
      method: "POST",
      path: `${PROJECT_BASE}/solutions/{solutionName}/getConfig`,
      operationId: "Solutions_GetConfig",
      inputSchema: solutionParamsSchema,
      handler: (input) =>
        run(solutionParamsSchema, input, async (parsed): Promise<SolutionConfig> =>
          client.solutionsGetConfig({ ...projectScope(parsed), solutionName: parsed.solutionName }, {
            apiVersion: parsed.apiVersion,
          })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
