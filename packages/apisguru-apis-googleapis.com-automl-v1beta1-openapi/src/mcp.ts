import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud AutoML API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-automl-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const commonQueryShape = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback parameter."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().optional().describe("Opaque quota identifier, up to 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
};

const COMMON_QUERY_KEYS: ReadonlyArray<readonly [string, string]> = [
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadType", "uploadType"],
  ["uploadProtocol", "upload_protocol"],
  ["xgafv", "$.xgafv"],
];

const jsonObject = z.record(z.string(), z.unknown());

const bodySchemas = {
  columnSpec: z
    .object({
      name: z.string().optional(),
      displayName: z.string().optional(),
      dataType: jsonObject.optional(),
      etag: z.string().optional(),
      dataStats: jsonObject.optional(),
      topCorrelatedColumns: z.array(jsonObject).optional(),
    })
    .strict(),
  batchPredictRequest: z
    .object({
      inputConfig: jsonObject.describe("Required. Input configuration for batch prediction."),
      outputConfig: jsonObject.describe("Required. Where output predictions are written."),
      params: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
  cancelOperationRequest: z.object({}).strict(),
  deployModelRequest: z
    .object({
      imageClassificationModelDeploymentMetadata: jsonObject.optional(),
      imageObjectDetectionModelDeploymentMetadata: jsonObject.optional(),
    })
    .strict(),
  exportModelRequest: z.object({ outputConfig: jsonObject }).strict(),
  exportDataRequest: z.object({ outputConfig: jsonObject }).strict(),
  exportEvaluatedExamplesRequest: z.object({ outputConfig: jsonObject }).strict(),
  importDataRequest: z.object({ inputConfig: jsonObject }).strict(),
  predictRequest: z
    .object({
      payload: jsonObject.describe("Required. Payload to perform a prediction on."),
      params: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
  undeployModelRequest: z.object({}).strict(),
  waitOperationRequest: z.object({ timeout: z.string().optional() }).strict(),
  dataset: z
    .object({
      name: z.string().optional(),
      displayName: z.string().optional(),
      description: z.string().optional(),
      etag: z.string().optional(),
      exampleCount: z.number().int().optional(),
      tablesDatasetMetadata: jsonObject.optional(),
      translationDatasetMetadata: jsonObject.optional(),
      textSentimentDatasetMetadata: jsonObject.optional(),
      imageClassificationDatasetMetadata: jsonObject.optional(),
      imageObjectDetectionDatasetMetadata: jsonObject.optional(),
      textClassificationDatasetMetadata: jsonObject.optional(),
      textExtractionDatasetMetadata: jsonObject.optional(),
      videoClassificationDatasetMetadata: jsonObject.optional(),
      videoObjectTrackingDatasetMetadata: jsonObject.optional(),
    })
    .strict(),
  model: z
    .object({
      name: z.string().optional(),
      displayName: z.string().optional(),
      datasetId: z.string().optional(),
      deploymentState: z.enum(["DEPLOYMENT_STATE_UNSPECIFIED", "DEPLOYED", "UNDEPLOYED"]).optional(),
      tablesModelMetadata: jsonObject.optional(),
      translationModelMetadata: jsonObject.optional(),
      textClassificationModelMetadata: jsonObject.optional(),
      textExtractionModelMetadata: jsonObject.optional(),
      textSentimentModelMetadata: jsonObject.optional(),
      imageClassificationModelMetadata: jsonObject.optional(),
      imageObjectDetectionModelMetadata: jsonObject.optional(),
      videoClassificationModelMetadata: jsonObject.optional(),
      videoObjectTrackingModelMetadata: jsonObject.optional(),
    })
    .strict(),
  setIamPolicyRequest: z.object({ policy: jsonObject }).strict(),
  testIamPermissionsRequest: z.object({ permissions: z.array(z.string()) }).strict(),
};

interface ToolDef<Schema extends z.ZodObject<z.ZodRawShape>> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  pathParams: readonly string[];
  queryKeys?: readonly string[];
  bodyKey?: string;
  schema: Schema;
}

function pickQuery(input: Record<string, unknown>, keys: readonly string[]): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of keys) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

function commonQuery(input: Record<string, unknown>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [field, param] of COMMON_QUERY_KEYS) {
    const value = input[field];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[param] = value;
    }
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

function makeTool<Schema extends z.ZodObject<z.ZodRawShape>>(client: OrchidClient, def: ToolDef<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) =>
      run(def.schema, input, async (parsed) => {
        const record = parsed as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const key of def.pathParams) {
          const value = record[key];
          if (typeof value !== "string" || value.length === 0) {
            throw new Error(`Missing path parameter: ${key}`);
          }
          pathParams[key] = value;
        }
        const query = { ...commonQuery(record), ...pickQuery(record, def.queryKeys ?? []) };
        const body = def.bodyKey === undefined ? undefined : record[def.bodyKey];
        return client.call(def.method, def.path, pathParams, { query, body });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: readonly McpTool[] = [
    makeTool(client, {
      name: "delete_operation",
      description: "Deletes a long-running operation from DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "automl.projects.locations.operations.delete",
      pathParams: ["name"],
      schema: z.object({ name: z.string().min(1), ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation from GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "automl.projects.locations.operations.get",
      pathParams: ["name"],
      queryKeys: ["fieldMask"],
      schema: z.object({ name: z.string().min(1), fieldMask: z.string().optional(), ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "patch_column_spec",
      description: "Updates a column spec via PATCH /v1beta1/{name}.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "automl.projects.locations.datasets.tableSpecs.columnSpecs.patch",
      pathParams: ["name"],
      queryKeys: ["updateMask"],
      bodyKey: "body",
      schema: z
        .object({
          name: z.string().min(1),
          updateMask: z.string().optional(),
          body: bodySchemas.columnSpec,
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "list_locations",
      description: "Lists supported locations for the service from GET /v1beta1/{name}/locations.",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "automl.projects.locations.list",
      pathParams: ["name"],
      queryKeys: ["filter", "pageSize", "pageToken"],
      schema: z
        .object({
          name: z.string().min(1),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "list_operations",
      description: "Lists operations matching a filter from GET /v1beta1/{name}/operations.",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "automl.projects.locations.operations.list",
      pathParams: ["name"],
      queryKeys: ["filter", "pageSize", "pageToken"],
      schema: z
        .object({
          name: z.string().min(1),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "batch_predict",
      description: "Performs a batch prediction from POST /v1beta1/{name}:batchPredict.",
      method: "POST",
      path: "/v1beta1/{name}:batchPredict",
      operationId: "automl.projects.locations.models.batchPredict",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.batchPredictRequest, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of an operation from POST /v1beta1/{name}:cancel.",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "automl.projects.locations.operations.cancel",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z
        .object({ name: z.string().min(1), body: bodySchemas.cancelOperationRequest.optional(), ...commonQueryShape })
        .strict(),
    }),
    makeTool(client, {
      name: "deploy_model",
      description: "Deploys a model from POST /v1beta1/{name}:deploy.",
      method: "POST",
      path: "/v1beta1/{name}:deploy",
      operationId: "automl.projects.locations.models.deploy",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.deployModelRequest.optional(), ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "export_model",
      description: "Exports a trained model from POST /v1beta1/{name}:export.",
      method: "POST",
      path: "/v1beta1/{name}:export",
      operationId: "automl.projects.locations.models.export",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.exportModelRequest, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "export_data",
      description: "Exports dataset data from POST /v1beta1/{name}:exportData.",
      method: "POST",
      path: "/v1beta1/{name}:exportData",
      operationId: "automl.projects.locations.datasets.exportData",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.exportDataRequest, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "export_evaluated_examples",
      description: "Exports evaluated examples from POST /v1beta1/{name}:exportEvaluatedExamples.",
      method: "POST",
      path: "/v1beta1/{name}:exportEvaluatedExamples",
      operationId: "automl.projects.locations.models.exportEvaluatedExamples",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z
        .object({ name: z.string().min(1), body: bodySchemas.exportEvaluatedExamplesRequest, ...commonQueryShape })
        .strict(),
    }),
    makeTool(client, {
      name: "import_data",
      description: "Imports data into a dataset from POST /v1beta1/{name}:importData.",
      method: "POST",
      path: "/v1beta1/{name}:importData",
      operationId: "automl.projects.locations.datasets.importData",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.importDataRequest, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "predict",
      description: "Performs an online prediction from POST /v1beta1/{name}:predict.",
      method: "POST",
      path: "/v1beta1/{name}:predict",
      operationId: "automl.projects.locations.models.predict",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.predictRequest, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "undeploy_model",
      description: "Undeploys a model from POST /v1beta1/{name}:undeploy.",
      method: "POST",
      path: "/v1beta1/{name}:undeploy",
      operationId: "automl.projects.locations.models.undeploy",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.undeployModelRequest.optional(), ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "wait_operation",
      description: "Waits until an operation is done or times out from POST /v1beta1/{name}:wait.",
      method: "POST",
      path: "/v1beta1/{name}:wait",
      operationId: "automl.projects.locations.operations.wait",
      pathParams: ["name"],
      bodyKey: "body",
      schema: z.object({ name: z.string().min(1), body: bodySchemas.waitOperationRequest.optional(), ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "list_column_specs",
      description: "Lists column specs in a table spec from GET /v1beta1/{parent}/columnSpecs.",
      method: "GET",
      path: "/v1beta1/{parent}/columnSpecs",
      operationId: "automl.projects.locations.datasets.tableSpecs.columnSpecs.list",
      pathParams: ["parent"],
      queryKeys: ["fieldMask", "filter", "pageSize", "pageToken"],
      schema: z
        .object({
          parent: z.string().min(1),
          fieldMask: z.string().optional(),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "list_datasets",
      description: "Lists datasets in a project from GET /v1beta1/{parent}/datasets.",
      method: "GET",
      path: "/v1beta1/{parent}/datasets",
      operationId: "automl.projects.locations.datasets.list",
      pathParams: ["parent"],
      queryKeys: ["filter", "pageSize", "pageToken"],
      schema: z
        .object({
          parent: z.string().min(1),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "create_dataset",
      description: "Creates a dataset from POST /v1beta1/{parent}/datasets.",
      method: "POST",
      path: "/v1beta1/{parent}/datasets",
      operationId: "automl.projects.locations.datasets.create",
      pathParams: ["parent"],
      bodyKey: "body",
      schema: z.object({ parent: z.string().min(1), body: bodySchemas.dataset, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "list_model_evaluations",
      description: "Lists model evaluations from GET /v1beta1/{parent}/modelEvaluations.",
      method: "GET",
      path: "/v1beta1/{parent}/modelEvaluations",
      operationId: "automl.projects.locations.models.modelEvaluations.list",
      pathParams: ["parent"],
      queryKeys: ["filter", "pageSize", "pageToken"],
      schema: z
        .object({
          parent: z.string().min(1),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "list_models",
      description: "Lists models from GET /v1beta1/{parent}/models.",
      method: "GET",
      path: "/v1beta1/{parent}/models",
      operationId: "automl.projects.locations.models.list",
      pathParams: ["parent"],
      queryKeys: ["filter", "pageSize", "pageToken"],
      schema: z
        .object({
          parent: z.string().min(1),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "create_model",
      description: "Creates a model from POST /v1beta1/{parent}/models.",
      method: "POST",
      path: "/v1beta1/{parent}/models",
      operationId: "automl.projects.locations.models.create",
      pathParams: ["parent"],
      bodyKey: "body",
      schema: z.object({ parent: z.string().min(1), body: bodySchemas.model, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "list_table_specs",
      description: "Lists table specs in a dataset from GET /v1beta1/{parent}/tableSpecs.",
      method: "GET",
      path: "/v1beta1/{parent}/tableSpecs",
      operationId: "automl.projects.locations.datasets.tableSpecs.list",
      pathParams: ["parent"],
      queryKeys: ["fieldMask", "filter", "pageSize", "pageToken"],
      schema: z
        .object({
          parent: z.string().min(1),
          fieldMask: z.string().optional(),
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "get_iam_policy",
      description: "Gets the IAM access control policy from GET /v1beta1/{resource}:getIamPolicy.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "automl.projects.locations.models.getIamPolicy",
      pathParams: ["resource"],
      queryKeys: ["options.requestedPolicyVersion"],
      schema: z
        .object({
          resource: z.string().min(1),
          "options.requestedPolicyVersion": z.number().int().optional(),
          ...commonQueryShape,
        })
        .strict(),
    }),
    makeTool(client, {
      name: "set_iam_policy",
      description: "Sets the IAM access control policy from POST /v1beta1/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "automl.projects.locations.models.setIamPolicy",
      pathParams: ["resource"],
      bodyKey: "body",
      schema: z.object({ resource: z.string().min(1), body: bodySchemas.setIamPolicyRequest, ...commonQueryShape }).strict(),
    }),
    makeTool(client, {
      name: "test_iam_permissions",
      description: "Returns caller permissions on a resource from POST /v1beta1/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "automl.projects.locations.testIamPermissions",
      pathParams: ["resource"],
      bodyKey: "body",
      schema: z
        .object({ resource: z.string().min(1), body: bodySchemas.testIamPermissionsRequest, ...commonQueryShape })
        .strict(),
    }),
  ];
  return tools;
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
