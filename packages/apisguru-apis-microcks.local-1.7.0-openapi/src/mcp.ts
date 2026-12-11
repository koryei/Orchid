import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ImportJob,
  type Metadata,
  type OperationOverrideDTO,
  type Secret,
  type TestRequest,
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

/** Semantic MCP server exposing every operation of the Microcks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microcks.local-1.7.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted nesting depth for any tool input (DoS guard). */
const MAX_INPUT_DEPTH = 64;
/** Maximum accepted node count for any tool input (DoS guard). */
const MAX_INPUT_NODES = 50_000;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters are rejected everywhere they could reach a header or log. */
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\r\n]/;

/** Longest accepted string field, keeping payloads bounded and regex work linear. */
const MAX_STRING = 4_096;

/**
 * Bounded string.
 *
 * The explicit maximum keeps payloads small so no schema check can be turned
 * into a denial of service; control characters are rejected up front by
 * {@link assertSafeInput} so no value can carry a CRLF injection.
 */
function boundedString(max = MAX_STRING): z.ZodString {
  return z.string().max(max);
}

const idSchema = boundedString(256).min(1).describe("Unique identifier of the entity to manage");
const pageSchema = z.number().int().min(0).max(1_000_000).optional().describe("Page to retrieve (starts at 0)");
const sizeSchema = z
  .number()
  .int()
  .min(1)
  .max(1_000)
  .optional()
  .describe("Maximum number of items per page");
const daySchema = z
  .string()
  .max(8)
  .regex(/^\d{8}$/)
  .optional()
  .describe("Day formatted with the yyyyMMdd pattern (defaults to today)");
const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(1_000)
  .optional()
  .describe("Maximum number of entries to return");

/** Key schema for open maps: rejects prototype-polluting keys. */
const safeKeySchema = z
  .string()
  .max(256)
  .refine((key) => !UNSAFE_KEYS.has(key), { message: "Unsafe object key rejected" });

const metadataSchema = z
  .object({
    annotations: z.record(safeKeySchema, boundedString()).optional(),
    createdOn: z.number().int(),
    lastUpdate: z.number().int(),
    labels: z.record(safeKeySchema, boundedString()).optional(),
  })
  .strict();

const secretRefSchema = z
  .object({ secretId: boundedString(256).min(1), name: boundedString(256).min(1) })
  .strict();

const serviceRefSchema = z
  .object({
    serviceId: boundedString(256).min(1),
    name: boundedString(256).min(1),
    version: boundedString(256).min(1),
  })
  .strict();

const bindingSchema = z
  .object({
    type: z.enum(["KAFKA", "MQTT", "WS", "AMQP", "NATS", "GOOGLEPUBSUB"]),
    destinationName: boundedString().min(1),
    destinationType: boundedString().optional(),
    keyType: boundedString().optional(),
    method: boundedString().optional(),
    persistent: z.boolean().optional(),
    qoS: boundedString().optional(),
  })
  .strict();

const operationSchema = z
  .object({
    name: boundedString().min(1),
    method: boundedString().min(1),
    bindings: z.record(safeKeySchema, bindingSchema).optional(),
    defaultDelay: z.number().optional(),
    dispatcher: boundedString().optional(),
    dispatcherRules: boundedString().optional(),
    inputName: boundedString().optional(),
    outputName: boundedString().optional(),
    parameterContraints: z.array(z.record(safeKeySchema, z.unknown())).max(128).optional(),
    resourcePaths: z.array(boundedString()).max(128).optional(),
  })
  .strict();

const serviceSchema = z
  .object({
    id: boundedString(256).optional(),
    metadata: metadataSchema.optional(),
    name: boundedString().min(1),
    operations: z.array(operationSchema).max(1_000).optional(),
    type: z.enum(["REST", "SOAP_HTTP", "GENERIC_REST", "GENERIC_EVENT", "EVENT", "GRPC", "GRAPHQL"]),
    version: boundedString().min(1),
    xmlNS: boundedString().optional(),
  })
  .strict();

const importJobSchema = z
  .object({
    name: boundedString().min(1),
    repositoryUrl: boundedString().url(),
    active: z.boolean().optional(),
    createdDate: boundedString().optional(),
    etag: boundedString().optional(),
    frequency: boundedString().optional(),
    id: boundedString(256).optional(),
    lastImportDate: boundedString().optional(),
    lastImportError: boundedString().optional(),
    mainArtifact: z.boolean().optional(),
    metadata: metadataSchema.optional(),
    repositoryDisableSSLValidation: z.boolean().optional(),
    secretRef: secretRefSchema.optional(),
    serviceRefs: z.array(serviceRefSchema).max(1_000).optional(),
  })
  .strict();

const secretSchema = z
  .object({
    name: boundedString().min(1),
    description: boundedString(),
    id: boundedString(256).optional(),
    username: boundedString().optional(),
    password: boundedString().optional(),
    token: boundedString().optional(),
    tokenHeader: boundedString(256).optional(),
    caCertPem: boundedString(MAX_STRING * 16).optional(),
  })
  .strict();

const runnerTypeSchema = z.enum([
  "HTTP",
  "SOAP_HTTP",
  "SOAP_UI",
  "POSTMAN",
  "OPEN_API_SCHEMA",
  "ASYNC_API_SCHEMA",
  "GRPC_PROTOBUF",
  "GRAPHQL_SCHEMA",
]);

const operationHeadersSchema = z.record(
  safeKeySchema,
  z.array(z.object({ name: boundedString(256).min(1), values: boundedString() }).strict()).max(64)
);

const testRequestSchema = z
  .object({
    serviceId: boundedString(256).min(1),
    testEndpoint: boundedString().min(1),
    runnerType: runnerTypeSchema,
    timeout: z.number().int().min(0),
    filteredOperations: z.array(boundedString()).max(1_000).optional(),
    operationHeaders: operationHeadersSchema.optional(),
    secretName: boundedString(256).optional(),
  })
  .strict();

const operationOverrideSchema = z
  .object({
    defaultDelay: z.number().int().optional(),
    dispatcher: boundedString().optional(),
    dispatcherRules: boundedString().optional(),
    parameterConstraints: z
      .array(
        z
          .object({
            name: boundedString().min(1),
            in: z.enum(["path", "query", "header"]).optional(),
            mustMatchRegexp: boundedString().optional(),
            recopy: z.boolean().optional(),
            required: z.boolean().optional(),
          })
          .strict()
      )
      .max(128)
      .optional(),
  })
  .strict();

const fileSchema = boundedString(MAX_STRING * 64)
  .min(1)
  .describe("Raw text content of the uploaded artifact file");
const fileNameSchema = boundedString(256).min(1).default("artifact.json").describe("Name of the uploaded file");

const emptySchema = z.object({}).strict();

/**
 * Reject hostile input shapes before a schema ever walks them.
 *
 * The walk is iterative, so a payload nested thousands of levels deep cannot
 * exhaust the stack. Prototype-polluting keys and control characters (the only
 * way a CRLF/header injection could travel) are refused outright.
 */
function assertSafeInput(input: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input too large");
    }
    if (current.depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nested too deeply");
    }
    const node = current.node;
    if (typeof node === "string") {
      if (CONTROL_CHARACTERS.test(node)) {
        throw new Error("Control characters are not allowed");
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error("Unsafe object key rejected");
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: current.depth + 1 });
    }
  }
}

/**
 * Strip anything that looks like a credential from an outbound message.
 *
 * Errors are surfaced to MCP clients, so bearer tokens, basic credentials and
 * long opaque secrets must never be echoed back.
 */
function redact(message: string): string {
  return message
    .replace(/\b(bearer|basic|token|apikey|api[_-]?key)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]")
    .replace(/[A-Za-z0-9._~+/=-]{40,}/g, "[REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError && error.status >= 400 ? error.status : 0;
  const safe = redact(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    assertSafeInput(input);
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

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string; schema: Schema },
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: (input) => run(meta.schema, input, execute),
  };
}

function toBlob(content: string, fileName: string): Blob {
  return new Blob([content], { type: fileName.endsWith(".json") ? "application/json" : "application/octet-stream" });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "upload_artifact",
        description:
          "Upload an artifact (OpenAPI, AsyncAPI, Postman, ...) to be imported by Microcks (POST /artifact/upload).",
        method: "POST",
        path: "/artifact/upload",
        operationId: "uploadArtifact",
        schema: z.object({ file: fileSchema, fileName: fileNameSchema, mainArtifact: z.boolean() }).strict(),
      },
      async (parsed) =>
        client.uploadArtifact(toBlob(parsed.file, parsed.fileName), parsed.mainArtifact, parsed.fileName)
    ),
    tool(
      {
        name: "export_snapshot",
        description: "Export a repository snapshot containing the requested services (GET /export).",
        method: "GET",
        path: "/export",
        operationId: "exportSnapshot",
        schema: z.object({ serviceIds: z.array(boundedString(256).min(1)).min(1).max(1_000) }).strict(),
      },
      async (parsed) => client.exportSnapshot(parsed.serviceIds)
    ),
    tool(
      {
        name: "get_features_configuration",
        description: "Read the optional features configuration of the Microcks instance (GET /features/config).",
        method: "GET",
        path: "/features/config",
        operationId: "GetFeaturesConfiguration",
        schema: emptySchema,
      },
      async () => client.getFeaturesConfiguration()
    ),
    tool(
      {
        name: "import_snapshot",
        description: "Import a repository snapshot previously exported from Microcks (POST /import).",
        method: "POST",
        path: "/import",
        operationId: "importSnapshot",
        schema: z.object({ file: fileSchema, fileName: fileNameSchema }).strict(),
      },
      async (parsed) => client.importSnapshot(toBlob(parsed.file, parsed.fileName), parsed.fileName)
    ),
    tool(
      {
        name: "get_import_jobs",
        description: "List the ImportJobs, optionally paged and filtered by name (GET /jobs).",
        method: "GET",
        path: "/jobs",
        operationId: "GetImportJobs",
        schema: z.object({ page: pageSchema, size: sizeSchema, name: boundedString(256).optional() }).strict(),
      },
      async (parsed) => client.getImportJobs({ page: parsed.page, size: parsed.size, name: parsed.name })
    ),
    tool(
      {
        name: "create_import_job",
        description: "Create a new ImportJob polling a repository artifact (POST /jobs).",
        method: "POST",
        path: "/jobs",
        operationId: "CreateImportJob",
        schema: z.object({ job: importJobSchema }).strict(),
      },
      async (parsed) => client.createImportJob(parsed.job as ImportJob)
    ),
    tool(
      {
        name: "get_import_job_counter",
        description: "Count the ImportJobs stored in Microcks (GET /jobs/count).",
        method: "GET",
        path: "/jobs/count",
        operationId: "GetImportJobCounter",
        schema: emptySchema,
      },
      async () => client.getImportJobCounter()
    ),
    tool(
      {
        name: "delete_import_job",
        description: "Delete an ImportJob by identifier (DELETE /jobs/{id}).",
        method: "DELETE",
        path: "/jobs/{id}",
        operationId: "DeleteImportJob",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.deleteImportJob(parsed.id)
    ),
    tool(
      {
        name: "get_import_job",
        description: "Retrieve an ImportJob by identifier (GET /jobs/{id}).",
        method: "GET",
        path: "/jobs/{id}",
        operationId: "GetImportJob",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.getImportJob(parsed.id)
    ),
    tool(
      {
        name: "update_import_job",
        description: "Update an existing ImportJob (POST /jobs/{id}).",
        method: "POST",
        path: "/jobs/{id}",
        operationId: "UpdateImportJob",
        schema: z.object({ id: idSchema, job: importJobSchema }).strict(),
      },
      async (parsed) => client.updateImportJob(parsed.id, parsed.job as ImportJob)
    ),
    tool(
      {
        name: "activate_import_job",
        description: "Activate an ImportJob so that it gets executed (PUT /jobs/{id}/activate).",
        method: "PUT",
        path: "/jobs/{id}/activate",
        operationId: "ActivateImportJob",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.activateImportJob(parsed.id)
    ),
    tool(
      {
        name: "start_import_job",
        description: "Start an ImportJob immediately (PUT /jobs/{id}/start).",
        method: "PUT",
        path: "/jobs/{id}/start",
        operationId: "StartImportJob",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.startImportJob(parsed.id)
    ),
    tool(
      {
        name: "stop_import_job",
        description: "Stop an ImportJob so that it is not executed anymore (PUT /jobs/{id}/stop).",
        method: "PUT",
        path: "/jobs/{id}/stop",
        operationId: "StopImportJob",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.stopImportJob(parsed.id)
    ),
    tool(
      {
        name: "get_keycloak_config",
        description: "Read the Keycloak / SSO authentication configuration (GET /keycloak/config).",
        method: "GET",
        path: "/keycloak/config",
        operationId: "GetKeycloakConfig",
        schema: emptySchema,
      },
      async () => client.getKeycloakConfig()
    ),
    tool(
      {
        name: "get_conformance_metrics_aggregation",
        description: "Aggregate the conformance metrics across services (GET /metrics/conformance/aggregate).",
        method: "GET",
        path: "/metrics/conformance/aggregate",
        operationId: "GetConformanceMetricsAggregation",
        schema: emptySchema,
      },
      async () => client.getConformanceMetricsAggregation()
    ),
    tool(
      {
        name: "get_service_test_conformance_metric",
        description: "Read the test conformance metric of one Service (GET /metrics/conformance/service/{serviceId}).",
        method: "GET",
        path: "/metrics/conformance/service/{serviceId}",
        operationId: "GetServiceTestConformanceMetric",
        schema: z.object({ serviceId: idSchema }).strict(),
      },
      async (parsed) => client.getServiceTestConformanceMetric(parsed.serviceId)
    ),
    tool(
      {
        name: "get_aggregated_invocations_stats",
        description: "Read aggregated mock invocation statistics for a day (GET /metrics/invocations/global).",
        method: "GET",
        path: "/metrics/invocations/global",
        operationId: "GetAggregatedInvocationsStats",
        schema: z.object({ day: daySchema }).strict(),
      },
      async (parsed) => client.getAggregatedInvocationsStats(parsed.day)
    ),
    tool(
      {
        name: "get_latest_aggregated_invocations_stats",
        description: "Read invocation counters for the latest days (GET /metrics/invocations/global/latest).",
        method: "GET",
        path: "/metrics/invocations/global/latest",
        operationId: "GetLatestAggregatedInvocationsStats",
        schema: z.object({ limit: limitSchema }).strict(),
      },
      async (parsed) => client.getLatestAggregatedInvocationsStats(parsed.limit)
    ),
    tool(
      {
        name: "get_top_invocations_stats_by_day",
        description: "Read the top invoked mocks for a day (GET /metrics/invocations/top).",
        method: "GET",
        path: "/metrics/invocations/top",
        operationId: "GetTopIvnocationsStatsByDay",
        schema: z.object({ day: daySchema, limit: limitSchema }).strict(),
      },
      async (parsed) => client.getTopInvocationsStatsByDay({ day: parsed.day, limit: parsed.limit })
    ),
    tool(
      {
        name: "get_invocation_stats_by_service",
        description:
          "Read mock invocation statistics for one Service (GET /metrics/invocations/{serviceName}/{serviceVersion}).",
        method: "GET",
        path: "/metrics/invocations/{serviceName}/{serviceVersion}",
        operationId: "GetInvocationStatsByService",
        schema: z
          .object({
            serviceName: boundedString(256).min(1),
            serviceVersion: boundedString(256).min(1),
            day: daySchema,
          })
          .strict(),
      },
      async (parsed) =>
        client.getInvocationStatsByService(parsed.serviceName, parsed.serviceVersion, parsed.day)
    ),
    tool(
      {
        name: "get_latest_test_results",
        description: "Read the latest test results summaries (GET /metrics/tests/latest).",
        method: "GET",
        path: "/metrics/tests/latest",
        operationId: "GetLatestTestResults",
        schema: z.object({ limit: limitSchema }).strict(),
      },
      async (parsed) => client.getLatestTestResults(parsed.limit)
    ),
    tool(
      {
        name: "get_resources_by_service",
        description: "List the resources attached to a Service or API (GET /resources/service/{serviceId}).",
        method: "GET",
        path: "/resources/service/{serviceId}",
        operationId: "GetResourcesByService",
        schema: z.object({ serviceId: idSchema }).strict(),
      },
      async (parsed) => client.getResourcesByService(parsed.serviceId)
    ),
    tool(
      {
        name: "get_resource",
        description: "Retrieve a resource by its business name (GET /resources/{name}).",
        method: "GET",
        path: "/resources/{name}",
        operationId: "GetResource",
        schema: z.object({ name: boundedString(256).min(1) }).strict(),
      },
      async (parsed) => client.getResource(parsed.name)
    ),
    tool(
      {
        name: "get_secrets",
        description: "List the Secrets, optionally paged (GET /secrets).",
        method: "GET",
        path: "/secrets",
        operationId: "GetSecrets",
        schema: z.object({ page: pageSchema, size: sizeSchema }).strict(),
      },
      async (parsed) => client.getSecrets({ page: parsed.page, size: parsed.size })
    ),
    tool(
      {
        name: "create_secret",
        description: "Create a new Secret holding repository credentials (POST /secrets).",
        method: "POST",
        path: "/secrets",
        operationId: "CreateSecret",
        schema: z.object({ secret: secretSchema }).strict(),
      },
      async (parsed) => client.createSecret(parsed.secret as Secret)
    ),
    tool(
      {
        name: "get_secrets_counter",
        description: "Count the Secrets stored in Microcks (GET /secrets/count).",
        method: "GET",
        path: "/secrets/count",
        operationId: "GetSecretsCounter",
        schema: emptySchema,
      },
      async () => client.getSecretsCounter()
    ),
    tool(
      {
        name: "delete_secret",
        description: "Delete a Secret by identifier (DELETE /secrets/{id}).",
        method: "DELETE",
        path: "/secrets/{id}",
        operationId: "DeleteSecret",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.deleteSecret(parsed.id)
    ),
    tool(
      {
        name: "get_secret",
        description: "Retrieve a Secret by identifier (GET /secrets/{id}).",
        method: "GET",
        path: "/secrets/{id}",
        operationId: "GetSecret",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.getSecret(parsed.id)
    ),
    tool(
      {
        name: "update_secret",
        description: "Update an existing Secret (PUT /secrets/{id}).",
        method: "PUT",
        path: "/secrets/{id}",
        operationId: "UpdateSecret",
        schema: z.object({ id: idSchema, secret: secretSchema.optional() }).strict(),
      },
      async (parsed) => client.updateSecret(parsed.id, parsed.secret as Secret | undefined)
    ),
    tool(
      {
        name: "get_services",
        description: "List the Services and APIs, optionally paged (GET /services).",
        method: "GET",
        path: "/services",
        operationId: "GetServices",
        schema: z.object({ page: pageSchema, size: sizeSchema }).strict(),
      },
      async (parsed) => client.getServices({ page: parsed.page, size: parsed.size })
    ),
    tool(
      {
        name: "get_services_counter",
        description: "Count the Services stored in Microcks (GET /services/count).",
        method: "GET",
        path: "/services/count",
        operationId: "GetServicesCounter",
        schema: emptySchema,
      },
      async () => client.getServicesCounter()
    ),
    tool(
      {
        name: "get_services_labels",
        description: "List the labels already used by Services (GET /services/labels).",
        method: "GET",
        path: "/services/labels",
        operationId: "GetServicesLabels",
        schema: emptySchema,
      },
      async () => client.getServicesLabels()
    ),
    tool(
      {
        name: "search_services",
        description: "Search Services using a criterion map such as name or labels (GET /services/search).",
        method: "GET",
        path: "/services/search",
        operationId: "SearchServices",
        schema: z.object({ queryMap: z.record(safeKeySchema, boundedString(256)) }).strict(),
      },
      async (parsed) => client.searchServices(parsed.queryMap)
    ),
    tool(
      {
        name: "delete_service",
        description: "Delete a Service or API (DELETE /services/{id}).",
        method: "DELETE",
        path: "/services/{id}",
        operationId: "DeleteService",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.deleteService(parsed.id)
    ),
    tool(
      {
        name: "get_service",
        description: "Get a Service or API, optionally including messages details (GET /services/{id}).",
        method: "GET",
        path: "/services/{id}",
        operationId: "GetService",
        schema: z.object({ id: idSchema, messages: z.boolean().optional() }).strict(),
      },
      async (parsed) => client.getService(parsed.id, parsed.messages)
    ),
    tool(
      {
        name: "update_service_metadata",
        description: "Update the metadata (labels, annotations) of a Service (PUT /services/{id}/metadata).",
        method: "PUT",
        path: "/services/{id}/metadata",
        operationId: "UpdateServiceMetadata",
        schema: z.object({ id: idSchema, metadata: metadataSchema }).strict(),
      },
      async (parsed) => client.updateServiceMetadata(parsed.id, parsed.metadata as Metadata)
    ),
    tool(
      {
        name: "override_service_operation",
        description: "Override the delay, dispatcher and constraints of one operation (PUT /services/{id}/operation).",
        method: "PUT",
        path: "/services/{id}/operation",
        operationId: "OverrideServiceOperation",
        schema: z
          .object({ id: idSchema, operationName: boundedString(256).min(1), override: operationOverrideSchema })
          .strict(),
      },
      async (parsed) =>
        client.overrideServiceOperation(parsed.id, parsed.operationName, parsed.override as OperationOverrideDTO)
    ),
    tool(
      {
        name: "create_test",
        description: "Create and launch a new test on a Service endpoint (POST /tests).",
        method: "POST",
        path: "/tests",
        operationId: "CreateTest",
        schema: z.object({ request: testRequestSchema }).strict(),
      },
      async (parsed) => client.createTest(parsed.request as TestRequest)
    ),
    tool(
      {
        name: "get_test_results_by_service",
        description: "List the test results of a Service (GET /tests/service/{serviceId}).",
        method: "GET",
        path: "/tests/service/{serviceId}",
        operationId: "GetTestResultsByService",
        schema: z.object({ serviceId: idSchema }).strict(),
      },
      async (parsed) => client.getTestResultsByService(parsed.serviceId)
    ),
    tool(
      {
        name: "get_test_results_by_service_counter",
        description: "Count the test results of a Service (GET /tests/service/{serviceId}/count).",
        method: "GET",
        path: "/tests/service/{serviceId}/count",
        operationId: "GetTestResultsByServiceCounter",
        schema: z.object({ serviceId: idSchema }).strict(),
      },
      async (parsed) => client.getTestResultsByServiceCounter(parsed.serviceId)
    ),
    tool(
      {
        name: "get_test_result",
        description: "Retrieve a TestResult by identifier (GET /tests/{id}).",
        method: "GET",
        path: "/tests/{id}",
        operationId: "GetTestResult",
        schema: z.object({ id: idSchema }).strict(),
      },
      async (parsed) => client.getTestResult(parsed.id)
    ),
    tool(
      {
        name: "get_events_by_test_case",
        description: "List the event messages of a TestCase (GET /tests/{id}/events/{testCaseId}).",
        method: "GET",
        path: "/tests/{id}/events/{testCaseId}",
        operationId: "GetEventsByTestCase",
        schema: z.object({ id: idSchema, testCaseId: idSchema }).strict(),
      },
      async (parsed) => client.getEventsByTestCase(parsed.id, parsed.testCaseId)
    ),
    tool(
      {
        name: "get_messages_by_test_case",
        description: "List the request/response messages of a TestCase (GET /tests/{id}/messages/{testCaseId}).",
        method: "GET",
        path: "/tests/{id}/messages/{testCaseId}",
        operationId: "GetMessagesByTestCase",
        schema: z.object({ id: idSchema, testCaseId: idSchema }).strict(),
      },
      async (parsed) => client.getMessagesByTestCase(parsed.id, parsed.testCaseId)
    ),
    tool(
      {
        name: "report_test_case_result",
        description: "Report a TestCaseResult, typically from a test runner (POST /tests/{id}/testCaseResult).",
        method: "POST",
        path: "/tests/{id}/testCaseResult",
        operationId: "ReportTestCaseResult",
        schema: z
          .object({ id: idSchema, result: z.object({ operationName: boundedString(256).min(1) }).strict() })
          .strict(),
      },
      async (parsed) => client.reportTestCaseResult(parsed.id, parsed.result)
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
