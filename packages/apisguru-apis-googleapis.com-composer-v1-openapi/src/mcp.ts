import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Environment, type EnvironmentConfig } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Composer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-composer-v1-openapi";
const SERVER_VERSION = "0.0.1";

const environment = z
  .string()
  .min(1)
  .describe('Target environment: "projects/{projectId}/locations/{locationId}/environments/{environmentId}"');
const resourceName = z.string().min(1).describe("Fully-qualified resource name including projects/, locations/ and resource id");
const parentName = z
  .string()
  .min(1)
  .describe('Parent resource, e.g. "projects/{projectId}/locations/{locationId}" or an environment name');
const pageSize = z.number().int().min(1).optional().describe("Maximum number of items to return");
const pageToken = z.string().optional().describe("next_page_token from a previous List request");

const databaseFailoverBody = z.object({}).strict();
const executeAirflowCommandBody = z
  .object({
    command: z.string().optional().describe("Airflow command"),
    subcommand: z.string().optional().describe("Airflow subcommand"),
    parameters: z
      .array(z.string())
      .optional()
      .describe('Command arguments, e.g. ["my-dag-id"] or ["--foo=bar"]'),
  })
  .strict();
const loadSnapshotBody = z
  .object({
    snapshotPath: z.string().optional().describe('Cloud Storage path, e.g. "gs://bucket/snapshots/x"'),
    skipPypiPackagesInstallation: z.boolean().optional(),
    skipEnvironmentVariablesSetting: z.boolean().optional(),
    skipAirflowOverridesSetting: z.boolean().optional(),
    skipGcsDataCopying: z.boolean().optional(),
  })
  .strict();
const pollAirflowCommandBody = z
  .object({
    executionId: z.string().optional().describe("Unique ID of the command execution"),
    pod: z.string().optional().describe("Pod name where the command runs"),
    podNamespace: z.string().optional().describe("Pod namespace where the command runs"),
    nextLineNumber: z.number().int().min(0).optional().describe("Line number from which new logs are fetched"),
  })
  .strict();
const saveSnapshotBody = z
  .object({ snapshotLocation: z.string().optional().describe('Destination, e.g. "gs://bucket/snapshots"') })
  .strict();
const stopAirflowCommandBody = z
  .object({
    executionId: z.string().optional().describe("Unique ID of the command execution"),
    pod: z.string().optional().describe("Pod name where the command runs"),
    podNamespace: z.string().optional().describe("Pod namespace where the command runs"),
    force: z.boolean().optional().describe("Terminate forcefully (SIGKILL) instead of gracefully"),
  })
  .strict();
const environmentBody = z
  .object({
    name: z.string().optional().describe("Environment resource name"),
    labels: z.record(z.string(), z.string()).optional().describe("User-defined labels"),
    state: z.string().optional().describe("Current state of the environment"),
    config: z.record(z.string(), z.unknown()).optional().describe("Environment configuration object"),
    storageConfig: z.object({ bucket: z.string().optional() }).strict().optional(),
  })
  .strict();
const userWorkloadsSecretBody = z
  .object({
    name: z.string().optional().describe("Secret resource name"),
    data: z.record(z.string(), z.string()).optional().describe("Base64-encoded key/value payload"),
  })
  .strict();
const userWorkloadsConfigMapBody = z
  .object({
    name: z.string().optional().describe("ConfigMap resource name"),
    data: z.record(z.string(), z.string()).optional().describe("Key/value payload"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function toEnvironment(body: z.infer<typeof environmentBody>): Environment {
  return {
    name: body.name,
    labels: body.labels,
    state: body.state,
    storageConfig: body.storageConfig,
    config: body.config as EnvironmentConfig | undefined,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "database_failover",
      description: "Triggers database failover for a highly resilient Cloud Composer environment.",
      method: "POST",
      path: "/v1/{environment}:databaseFailover",
      operationId: "composer.projects.locations.environments.databaseFailover",
      inputSchema: z.object({ environment, body: databaseFailoverBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ environment, body: databaseFailoverBody.optional() }).strict(), input, (parsed) =>
          client.databaseFailover(parsed.environment, parsed.body ?? {})
        ),
    },
    {
      name: "execute_airflow_command",
      description: "Executes an Airflow CLI command inside a Cloud Composer environment.",
      method: "POST",
      path: "/v1/{environment}:executeAirflowCommand",
      operationId: "composer.projects.locations.environments.executeAirflowCommand",
      inputSchema: z.object({ environment, body: executeAirflowCommandBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ environment, body: executeAirflowCommandBody.optional() }).strict(), input, (parsed) =>
          client.executeAirflowCommand(parsed.environment, parsed.body ?? {})
        ),
    },
    {
      name: "fetch_database_properties",
      description: "Fetches the Airflow database properties (zones and failover replica availability).",
      method: "GET",
      path: "/v1/{environment}:fetchDatabaseProperties",
      operationId: "composer.projects.locations.environments.fetchDatabaseProperties",
      inputSchema: z.object({ environment }).strict(),
      handler: (input) =>
        run(z.object({ environment }).strict(), input, (parsed) => client.fetchDatabaseProperties(parsed.environment)),
    },
    {
      name: "load_snapshot",
      description: "Loads a saved snapshot into a Cloud Composer environment.",
      method: "POST",
      path: "/v1/{environment}:loadSnapshot",
      operationId: "composer.projects.locations.environments.loadSnapshot",
      inputSchema: z.object({ environment, body: loadSnapshotBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ environment, body: loadSnapshotBody.optional() }).strict(), input, (parsed) =>
          client.loadSnapshot(parsed.environment, parsed.body ?? {})
        ),
    },
    {
      name: "poll_airflow_command",
      description: "Polls an Airflow CLI command execution and fetches new log lines.",
      method: "POST",
      path: "/v1/{environment}:pollAirflowCommand",
      operationId: "composer.projects.locations.environments.pollAirflowCommand",
      inputSchema: z.object({ environment, body: pollAirflowCommandBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ environment, body: pollAirflowCommandBody.optional() }).strict(), input, (parsed) =>
          client.pollAirflowCommand(parsed.environment, parsed.body ?? {})
        ),
    },
    {
      name: "save_snapshot",
      description: "Creates a snapshot of a Cloud Composer environment into a Cloud Storage location.",
      method: "POST",
      path: "/v1/{environment}:saveSnapshot",
      operationId: "composer.projects.locations.environments.saveSnapshot",
      inputSchema: z.object({ environment, body: saveSnapshotBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ environment, body: saveSnapshotBody.optional() }).strict(), input, (parsed) =>
          client.saveSnapshot(parsed.environment, parsed.body ?? {})
        ),
    },
    {
      name: "stop_airflow_command",
      description: "Stops an Airflow CLI command execution, gracefully or forcefully.",
      method: "POST",
      path: "/v1/{environment}:stopAirflowCommand",
      operationId: "composer.projects.locations.environments.stopAirflowCommand",
      inputSchema: z.object({ environment, body: stopAirflowCommandBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ environment, body: stopAirflowCommandBody.optional() }).strict(), input, (parsed) =>
          client.stopAirflowCommand(parsed.environment, parsed.body ?? {})
        ),
    },
    {
      name: "delete_operation",
      description: "Deletes a long-running operation, indicating the client no longer cares about its result.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "composer.projects.locations.operations.delete",
      inputSchema: z.object({ name: resourceName }).strict(),
      handler: (input) => run(z.object({ name: resourceName }).strict(), input, (parsed) => client.deleteOperation(parsed.name)),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "composer.projects.locations.operations.get",
      inputSchema: z.object({ name: resourceName }).strict(),
      handler: (input) => run(z.object({ name: resourceName }).strict(), input, (parsed) => client.getOperation(parsed.name)),
    },
    {
      name: "patch_environment",
      description: "Updates fields of a Cloud Composer environment selected by an update mask.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "composer.projects.locations.environments.patch",
      inputSchema: z
        .object({
          name: resourceName,
          updateMask: z.string().optional().describe("Comma-separated list of Environment field paths to update"),
          body: environmentBody.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ name: resourceName, updateMask: z.string().optional(), body: environmentBody.optional() }).strict(),
          input,
          (parsed) =>
            client.patchEnvironment(parsed.name, parsed.body ? toEnvironment(parsed.body) : {}, {
              updateMask: parsed.updateMask,
            })
        ),
    },
    {
      name: "update_user_workloads_secret",
      description: "Updates a user workloads Secret of a Cloud Composer environment.",
      method: "PUT",
      path: "/v1/{name}",
      operationId: "composer.projects.locations.environments.userWorkloadsSecrets.update",
      inputSchema: z.object({ name: resourceName, body: userWorkloadsSecretBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ name: resourceName, body: userWorkloadsSecretBody.optional() }).strict(), input, (parsed) =>
          client.updateUserWorkloadsSecret(parsed.name, parsed.body ?? {})
        ),
    },
    {
      name: "list_operations",
      description: "Lists long-running operations that match an optional filter.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "composer.projects.locations.operations.list",
      inputSchema: z.object({ name: resourceName, filter: z.string().optional(), pageSize, pageToken }).strict(),
      handler: (input) =>
        run(
          z.object({ name: resourceName, filter: z.string().optional(), pageSize, pageToken }).strict(),
          input,
          (parsed) => client.listOperations(parsed.name, { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken })
        ),
    },
    {
      name: "list_environments",
      description: "Lists Cloud Composer environments in a project and location.",
      method: "GET",
      path: "/v1/{parent}/environments",
      operationId: "composer.projects.locations.environments.list",
      inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
      handler: (input) =>
        run(z.object({ parent: parentName, pageSize, pageToken }).strict(), input, (parsed) =>
          client.listEnvironments(parsed.parent, { pageSize: parsed.pageSize, pageToken: parsed.pageToken })
        ),
    },
    {
      name: "create_environment",
      description: "Creates a new Cloud Composer environment.",
      method: "POST",
      path: "/v1/{parent}/environments",
      operationId: "composer.projects.locations.environments.create",
      inputSchema: z.object({ parent: parentName, body: environmentBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ parent: parentName, body: environmentBody.optional() }).strict(), input, (parsed) =>
          client.createEnvironment(parsed.parent, parsed.body ? toEnvironment(parsed.body) : {})
        ),
    },
    {
      name: "list_image_versions",
      description: "Lists available Cloud Composer image versions for a location.",
      method: "GET",
      path: "/v1/{parent}/imageVersions",
      operationId: "composer.projects.locations.imageVersions.list",
      inputSchema: z.object({ parent: parentName, includePastReleases: z.boolean().optional(), pageSize, pageToken }).strict(),
      handler: (input) =>
        run(
          z.object({ parent: parentName, includePastReleases: z.boolean().optional(), pageSize, pageToken }).strict(),
          input,
          (parsed) =>
            client.listImageVersions(parsed.parent, {
              includePastReleases: parsed.includePastReleases,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "list_user_workloads_config_maps",
      description: "Lists user workloads ConfigMaps of an environment.",
      method: "GET",
      path: "/v1/{parent}/userWorkloadsConfigMaps",
      operationId: "composer.projects.locations.environments.userWorkloadsConfigMaps.list",
      inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
      handler: (input) =>
        run(z.object({ parent: parentName, pageSize, pageToken }).strict(), input, (parsed) =>
          client.listUserWorkloadsConfigMaps(parsed.parent, { pageSize: parsed.pageSize, pageToken: parsed.pageToken })
        ),
    },
    {
      name: "create_user_workloads_config_map",
      description: "Creates a user workloads ConfigMap in an environment.",
      method: "POST",
      path: "/v1/{parent}/userWorkloadsConfigMaps",
      operationId: "composer.projects.locations.environments.userWorkloadsConfigMaps.create",
      inputSchema: z.object({ parent: parentName, body: userWorkloadsConfigMapBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ parent: parentName, body: userWorkloadsConfigMapBody.optional() }).strict(), input, (parsed) =>
          client.createUserWorkloadsConfigMap(parsed.parent, parsed.body ?? {})
        ),
    },
    {
      name: "list_user_workloads_secrets",
      description: "Lists user workloads Secrets of an environment.",
      method: "GET",
      path: "/v1/{parent}/userWorkloadsSecrets",
      operationId: "composer.projects.locations.environments.userWorkloadsSecrets.list",
      inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
      handler: (input) =>
        run(z.object({ parent: parentName, pageSize, pageToken }).strict(), input, (parsed) =>
          client.listUserWorkloadsSecrets(parsed.parent, { pageSize: parsed.pageSize, pageToken: parsed.pageToken })
        ),
    },
    {
      name: "create_user_workloads_secret",
      description: "Creates a user workloads Secret in an environment.",
      method: "POST",
      path: "/v1/{parent}/userWorkloadsSecrets",
      operationId: "composer.projects.locations.environments.userWorkloadsSecrets.create",
      inputSchema: z.object({ parent: parentName, body: userWorkloadsSecretBody.optional() }).strict(),
      handler: (input) =>
        run(z.object({ parent: parentName, body: userWorkloadsSecretBody.optional() }).strict(), input, (parsed) =>
          client.createUserWorkloadsSecret(parsed.parent, parsed.body ?? {})
        ),
    },
    {
      name: "list_workloads",
      description: "Lists the workloads running in a Cloud Composer environment.",
      method: "GET",
      path: "/v1/{parent}/workloads",
      operationId: "composer.projects.locations.environments.workloads.list",
      inputSchema: z.object({ parent: parentName, filter: z.string().optional(), pageSize, pageToken }).strict(),
      handler: (input) =>
        run(
          z.object({ parent: parentName, filter: z.string().optional(), pageSize, pageToken }).strict(),
          input,
          (parsed) =>
            client.listWorkloads(parsed.parent, {
              filter: parsed.filter,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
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
