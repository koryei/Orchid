import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  inspectJsonPayload,
  pathParamProblem,
  redactSecrets,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Cloud SQL Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-sqladmin-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest query string value accepted by a tool schema. */
const MAX_QUERY_LENGTH = 2048;

/** Longest tool name accepted by {@link McpServer.callTool}. */
const MAX_TOOL_NAME_LENGTH = 200;

/** Public SDK method used to execute one operation. */
type SdkMethod = Exclude<keyof OrchidClient, "buildUrl" | "constructor">;

/** Query parameter declaration: name plus optional wire type. */
type QuerySpec = readonly [name: string, type?: "string" | "integer" | "boolean"];

/** Declarative description of one OpenAPI operation. */
interface EndpointDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly sdk: SdkMethod;
  readonly summary: string;
  readonly query?: readonly QuerySpec[];
  readonly body?: boolean;
}

const ENDPOINTS: readonly EndpointDef[] = [
  { operationId: "sql.flags.list", method: "GET", path: "/v1/flags", sdk: "listFlags", summary: "Lists all available database flags for Cloud SQL instances.", query: [["databaseVersion"]] },
  { operationId: "sql.instances.list", method: "GET", path: "/v1/projects/{project}/instances", sdk: "listInstances", summary: "Lists instances under a given project.", query: [["filter"], ["maxResults", "integer"], ["pageToken"]] },
  { operationId: "sql.instances.insert", method: "POST", path: "/v1/projects/{project}/instances", sdk: "insertInstance", summary: "Creates a new Cloud SQL instance.", body: true },
  { operationId: "sql.instances.delete", method: "DELETE", path: "/v1/projects/{project}/instances/{instance}", sdk: "deleteInstance", summary: "Deletes a Cloud SQL instance." },
  { operationId: "sql.instances.get", method: "GET", path: "/v1/projects/{project}/instances/{instance}", sdk: "getInstance", summary: "Retrieves information about a Cloud SQL instance." },
  { operationId: "sql.instances.patch", method: "PATCH", path: "/v1/projects/{project}/instances/{instance}", sdk: "patchInstance", summary: "Partially updates settings of a Cloud SQL instance using patch semantics.", body: true },
  { operationId: "sql.instances.update", method: "PUT", path: "/v1/projects/{project}/instances/{instance}", sdk: "updateInstance", summary: "Updates settings of a Cloud SQL instance.", body: true },
  { operationId: "sql.instances.addServerCa", method: "POST", path: "/v1/projects/{project}/instances/{instance}/addServerCa", sdk: "addServerCa", summary: "Adds a new trusted Certificate Authority version for the instance." },
  { operationId: "sql.backupRuns.list", method: "GET", path: "/v1/projects/{project}/instances/{instance}/backupRuns", sdk: "listBackupRuns", summary: "Lists all backup runs associated with an instance in reverse chronological order.", query: [["maxResults", "integer"], ["pageToken"]] },
  { operationId: "sql.backupRuns.insert", method: "POST", path: "/v1/projects/{project}/instances/{instance}/backupRuns", sdk: "insertBackupRun", summary: "Creates a new backup run on demand.", body: true },
  { operationId: "sql.backupRuns.delete", method: "DELETE", path: "/v1/projects/{project}/instances/{instance}/backupRuns/{id}", sdk: "deleteBackupRun", summary: "Deletes the backup taken by a backup run." },
  { operationId: "sql.backupRuns.get", method: "GET", path: "/v1/projects/{project}/instances/{instance}/backupRuns/{id}", sdk: "getBackupRun", summary: "Retrieves a resource containing information about a backup run." },
  { operationId: "sql.instances.clone", method: "POST", path: "/v1/projects/{project}/instances/{instance}/clone", sdk: "cloneInstance", summary: "Creates a Cloud SQL instance as a clone of the source instance.", body: true },
  { operationId: "sql.connect.get", method: "GET", path: "/v1/projects/{project}/instances/{instance}/connectSettings", sdk: "getConnectSettings", summary: "Retrieves connect settings about a Cloud SQL instance.", query: [["readTime"]] },
  { operationId: "sql.sslCerts.createEphemeral", method: "POST", path: "/v1/projects/{project}/instances/{instance}/createEphemeral", sdk: "createEphemeral", summary: "Generates a short-lived X509 certificate signed by the instance private key.", body: true },
  { operationId: "sql.databases.list", method: "GET", path: "/v1/projects/{project}/instances/{instance}/databases", sdk: "listDatabases", summary: "Lists databases in the specified Cloud SQL instance." },
  { operationId: "sql.databases.insert", method: "POST", path: "/v1/projects/{project}/instances/{instance}/databases", sdk: "insertDatabase", summary: "Inserts a resource containing information about a database in an instance.", body: true },
  { operationId: "sql.databases.delete", method: "DELETE", path: "/v1/projects/{project}/instances/{instance}/databases/{database}", sdk: "deleteDatabase", summary: "Deletes a database from a Cloud SQL instance." },
  { operationId: "sql.databases.get", method: "GET", path: "/v1/projects/{project}/instances/{instance}/databases/{database}", sdk: "getDatabase", summary: "Retrieves information about a database inside a Cloud SQL instance." },
  { operationId: "sql.databases.patch", method: "PATCH", path: "/v1/projects/{project}/instances/{instance}/databases/{database}", sdk: "patchDatabase", summary: "Partially updates a database inside a Cloud SQL instance using patch semantics.", body: true },
  { operationId: "sql.databases.update", method: "PUT", path: "/v1/projects/{project}/instances/{instance}/databases/{database}", sdk: "updateDatabase", summary: "Updates a database inside a Cloud SQL instance.", body: true },
  { operationId: "sql.instances.demote", method: "POST", path: "/v1/projects/{project}/instances/{instance}/demote", sdk: "demoteInstance", summary: "Demotes a standalone instance to a read replica of an external server.", body: true },
  { operationId: "sql.instances.demoteMaster", method: "POST", path: "/v1/projects/{project}/instances/{instance}/demoteMaster", sdk: "demoteMaster", summary: "Demotes the stand-alone instance to a read replica for an external server.", body: true },
  { operationId: "sql.instances.export", method: "POST", path: "/v1/projects/{project}/instances/{instance}/export", sdk: "exportInstance", summary: "Exports data from a Cloud SQL instance to a Cloud Storage bucket.", body: true },
  { operationId: "sql.instances.failover", method: "POST", path: "/v1/projects/{project}/instances/{instance}/failover", sdk: "failoverInstance", summary: "Initiates a manual failover of a high availability primary instance.", body: true },
  { operationId: "sql.projects.instances.getDiskShrinkConfig", method: "GET", path: "/v1/projects/{project}/instances/{instance}/getDiskShrinkConfig", sdk: "getDiskShrinkConfig", summary: "Gets the disk shrink configuration for a given instance." },
  { operationId: "sql.projects.instances.getLatestRecoveryTime", method: "GET", path: "/v1/projects/{project}/instances/{instance}/getLatestRecoveryTime", sdk: "getLatestRecoveryTime", summary: "Gets the latest recovery time for a given instance." },
  { operationId: "sql.instances.import", method: "POST", path: "/v1/projects/{project}/instances/{instance}/import", sdk: "importInstance", summary: "Imports data into a Cloud SQL instance from a SQL dump or CSV file.", body: true },
  { operationId: "sql.instances.listServerCas", method: "GET", path: "/v1/projects/{project}/instances/{instance}/listServerCas", sdk: "listServerCas", summary: "Lists all of the trusted Certificate Authorities for the specified instance." },
  { operationId: "sql.projects.instances.performDiskShrink", method: "POST", path: "/v1/projects/{project}/instances/{instance}/performDiskShrink", sdk: "performDiskShrink", summary: "Performs a disk shrink on the primary instance.", body: true },
  { operationId: "sql.instances.promoteReplica", method: "POST", path: "/v1/projects/{project}/instances/{instance}/promoteReplica", sdk: "promoteReplica", summary: "Promotes the read replica instance to a stand-alone instance.", query: [["failover", "boolean"]] },
  { operationId: "sql.instances.reencrypt", method: "POST", path: "/v1/projects/{project}/instances/{instance}/reencrypt", sdk: "reencryptInstance", summary: "Reencrypts a CMEK instance with the latest key version.", body: true },
  { operationId: "sql.projects.instances.rescheduleMaintenance", method: "POST", path: "/v1/projects/{project}/instances/{instance}/rescheduleMaintenance", sdk: "rescheduleMaintenance", summary: "Reschedules the maintenance on the given instance.", body: true },
  { operationId: "sql.projects.instances.resetReplicaSize", method: "POST", path: "/v1/projects/{project}/instances/{instance}/resetReplicaSize", sdk: "resetReplicaSize", summary: "Resets the replica size to the primary instance disk size.", body: true },
  { operationId: "sql.instances.resetSslConfig", method: "POST", path: "/v1/projects/{project}/instances/{instance}/resetSslConfig", sdk: "resetSslConfig", summary: "Deletes all client certificates and generates a new server SSL certificate." },
  { operationId: "sql.instances.restart", method: "POST", path: "/v1/projects/{project}/instances/{instance}/restart", sdk: "restartInstance", summary: "Restarts a Cloud SQL instance." },
  { operationId: "sql.instances.restoreBackup", method: "POST", path: "/v1/projects/{project}/instances/{instance}/restoreBackup", sdk: "restoreBackup", summary: "Restores a backup of a Cloud SQL instance.", body: true },
  { operationId: "sql.instances.rotateServerCa", method: "POST", path: "/v1/projects/{project}/instances/{instance}/rotateServerCa", sdk: "rotateServerCa", summary: "Rotates the server certificate to one signed by the previously added CA.", body: true },
  { operationId: "sql.sslCerts.list", method: "GET", path: "/v1/projects/{project}/instances/{instance}/sslCerts", sdk: "listSslCerts", summary: "Lists all of the current SSL certificates for the instance." },
  { operationId: "sql.sslCerts.insert", method: "POST", path: "/v1/projects/{project}/instances/{instance}/sslCerts", sdk: "insertSslCert", summary: "Creates an SSL certificate and returns it with the private key and server CA.", body: true },
  { operationId: "sql.sslCerts.delete", method: "DELETE", path: "/v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}", sdk: "deleteSslCert", summary: "Deletes the SSL certificate identified by its SHA-1 fingerprint." },
  { operationId: "sql.sslCerts.get", method: "GET", path: "/v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}", sdk: "getSslCert", summary: "Retrieves a particular SSL certificate without its private key." },
  { operationId: "sql.projects.instances.startExternalSync", method: "POST", path: "/v1/projects/{project}/instances/{instance}/startExternalSync", sdk: "startExternalSync", summary: "Starts the external primary instance migration.", body: true },
  { operationId: "sql.instances.startReplica", method: "POST", path: "/v1/projects/{project}/instances/{instance}/startReplica", sdk: "startReplica", summary: "Starts the replication in the read replica instance." },
  { operationId: "sql.instances.stopReplica", method: "POST", path: "/v1/projects/{project}/instances/{instance}/stopReplica", sdk: "stopReplica", summary: "Stops the replication in the read replica instance." },
  { operationId: "sql.instances.switchover", method: "POST", path: "/v1/projects/{project}/instances/{instance}/switchover", sdk: "switchover", summary: "Switches over from the primary instance to the replica instance.", query: [["dbTimeout"]] },
  { operationId: "sql.instances.truncateLog", method: "POST", path: "/v1/projects/{project}/instances/{instance}/truncateLog", sdk: "truncateLog", summary: "Truncates the MySQL general and slow query log tables.", body: true },
  { operationId: "sql.users.delete", method: "DELETE", path: "/v1/projects/{project}/instances/{instance}/users", sdk: "deleteUser", summary: "Deletes a user from a Cloud SQL instance.", query: [["host"], ["name"]] },
  { operationId: "sql.users.list", method: "GET", path: "/v1/projects/{project}/instances/{instance}/users", sdk: "listUsers", summary: "Lists users in the specified Cloud SQL instance." },
  { operationId: "sql.users.insert", method: "POST", path: "/v1/projects/{project}/instances/{instance}/users", sdk: "insertUser", summary: "Creates a new user in a Cloud SQL instance.", body: true },
  { operationId: "sql.users.update", method: "PUT", path: "/v1/projects/{project}/instances/{instance}/users", sdk: "updateUser", summary: "Updates an existing user in a Cloud SQL instance.", query: [["host"], ["name"]], body: true },
  { operationId: "sql.users.get", method: "GET", path: "/v1/projects/{project}/instances/{instance}/users/{name}", sdk: "getUser", summary: "Retrieves a resource containing information about a user.", query: [["host"]] },
  { operationId: "sql.projects.instances.verifyExternalSyncSettings", method: "POST", path: "/v1/projects/{project}/instances/{instance}/verifyExternalSyncSettings", sdk: "verifyExternalSyncSettings", summary: "Verifies the external primary instance sync settings.", body: true },
  { operationId: "sql.connect.generateEphemeral", method: "POST", path: "/v1/projects/{project}/instances/{instance}:generateEphemeralCert", sdk: "generateEphemeralCert", summary: "Generates a short-lived X509 certificate for the target instance.", body: true },
  { operationId: "sql.operations.list", method: "GET", path: "/v1/projects/{project}/operations", sdk: "listOperations", summary: "Lists all instance operations in reverse chronological order.", query: [["instance"], ["maxResults", "integer"], ["pageToken"]] },
  { operationId: "sql.operations.get", method: "GET", path: "/v1/projects/{project}/operations/{operation}", sdk: "getOperation", summary: "Retrieves an instance operation that has been performed on an instance." },
  { operationId: "sql.operations.cancel", method: "POST", path: "/v1/projects/{project}/operations/{operation}/cancel", sdk: "cancelOperation", summary: "Cancels an instance operation that has been performed on an instance." },
  { operationId: "sql.tiers.list", method: "GET", path: "/v1/projects/{project}/tiers", sdk: "listTiers", summary: "Lists all available machine types (tiers) for Cloud SQL." },
];

/** Extract `{name}` placeholders from an OpenAPI path template. */
export function pathParamsOf(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

function toolName(operationId: string): string {
  return operationId.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** True when a string contains control characters that could split a header. */
function hasControlChars(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

function querySchema(spec: QuerySpec): z.ZodTypeAny {
  const [name, type] = spec;
  if (type === "integer") {
    return z.number().int().optional().describe(`Query parameter ${name}`);
  }
  if (type === "boolean") {
    return z.boolean().optional().describe(`Query parameter ${name}`);
  }
  return z
    .string()
    .max(MAX_QUERY_LENGTH)
    .refine((value) => !hasControlChars(value), { message: `Invalid character in query parameter ${name}` })
    .optional()
    .describe(`Query parameter ${name}`);
}

/** Strict Zod schema for the JSON request body of one operation. */
function bodySchema(): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value, ctx) => {
    if (value === undefined) {
      return;
    }
    const problem = inspectJsonPayload(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  });
  return guard.pipe(z.record(z.string(), z.unknown()).optional()).describe("JSON request body");
}

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(def: EndpointDef): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of pathParamsOf(def.path)) {
    shape[param] = z
      .string()
      .min(1)
      .refine((value) => pathParamProblem(param, value) === null, { message: `Unsafe path parameter ${param}` })
      .describe(`Path parameter ${param}`);
  }
  for (const spec of def.query ?? []) {
    shape[spec[0]] = querySchema(spec);
  }
  if (def.body) {
    shape.body = bodySchema();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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

function invoke(client: OrchidClient, method: SdkMethod, input: Record<string, unknown>): Promise<JsonObject> {
  const fn = client[method] as unknown as (arg: Record<string, unknown>) => Promise<JsonObject>;
  return fn.call(client, input);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((def) => {
    const schema = buildInputSchema(def);
    return {
      name: toolName(def.operationId),
      description: `${def.summary} (${def.method} ${def.path})`,
      method: def.method,
      path: def.path,
      operationId: def.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed): Promise<JsonObject> =>
          invoke(client, def.sdk, parsed as Record<string, unknown>)
        ),
    };
  });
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
      if (typeof name !== "string" || name.length === 0 || name.length > MAX_TOOL_NAME_LENGTH) {
        return { content: [{ type: "text", text: "Unknown tool: invalid tool name" }], isError: true };
      }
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
