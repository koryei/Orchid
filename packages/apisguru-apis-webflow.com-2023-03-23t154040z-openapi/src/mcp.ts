/**
 * Semantic MCP (Model Context Protocol) server surface for the Lucidtech API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link LucidtechClient}, giving 100% `(METHOD, path)` parity.
 */
import { z } from "zod";
import { LucidtechClient, OPERATIONS, type JsonValue, type OperationId } from "./client";

/** A single MCP tool exposing one API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: LucidtechClient) => Promise<unknown>;
}

/** Declarative definition of one tool; paths and methods come from {@link OPERATIONS}. */
interface ToolSpec {
  readonly name: string;
  readonly operationId: OperationId;
  readonly description: string;
  readonly query?: readonly string[];
  readonly body?: "required" | "optional";
  readonly bodySchema?: string;
}

const QUERY_DESCRIPTIONS: Readonly<Record<string, string>> = {
  nextToken: "Opaque pagination cursor returned by a previous response",
  maxResults: "Maximum number of items to return",
  order: "Sort direction: ascending or descending",
  sortBy: "Field used for sorting the results",
  status: "Filter by resource status",
  owner: "Filter by the owning organization id",
  datasetId: "Filter by dataset id",
  documentId: "Filter by document id",
  consentId: "Filter by consent id",
  workflowId: "Filter by workflow id",
  workflowExecutionId: "Filter by workflow execution id",
  transitionId: "Filter by transition id",
  transitionExecutionId: "Filter by transition execution id",
  executionId: "Filter by transition execution id",
  transitionType: "Filter by transition type: docker or manual",
  fromStartTime: "Only include executions started at or after this timestamp",
  toStartTime: "Only include executions started at or before this timestamp",
};

const PATH_PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  appClientId: "Identifier of the app client, e.g. las:app-client:my-client",
  assetId: "Identifier of the asset, e.g. las:asset:<32 hex characters>",
  datasetId: "Identifier of the dataset, e.g. las:dataset:<32 hex characters>",
  deploymentEnvironmentId: "Identifier of the deployment environment",
  documentId: "Identifier of the document, e.g. las:document:<32 hex characters>",
  logId: "Identifier of the log entry, e.g. las:log:<32 hex characters>",
  modelId: "Identifier of the model, e.g. las:model:my-model",
  dataBundleId: "Identifier of the data bundle, e.g. las:model-data-bundle:<32 hex characters>",
  trainingId: "Identifier of the training, e.g. las:model-training:<32 hex characters>",
  organizationId: "Identifier of the organization, e.g. las:organization:my-org",
  paymentMethodId: "Identifier of the payment method, e.g. las:payment-method:<32 hex characters>",
  planId: "Identifier of the plan, e.g. las:plan:my-plan",
  profileId: "Identifier of the user profile, e.g. las:profile:<32 hex characters>",
  secretId: "Identifier of the secret, e.g. las:secret:<32 hex characters>",
  transitionId: "Identifier of the transition, e.g. las:transition:commons-manual",
  executionId: "Identifier of the transition execution, e.g. las:transition-execution:<32 hex characters>",
  userId: "Identifier of the user, e.g. las:user:<32 hex characters>",
  workflowId: "Identifier of the workflow, e.g. las:workflow:<32 hex characters>",
};

const TOOL_SPECS: readonly ToolSpec[] = [
  // ---- appClients -------------------------------------------------------
  { name: "list_app_clients", operationId: "listAppClients", description: "List the OAuth app clients of the organization.", query: ["nextToken", "maxResults"] },
  { name: "preflight_app_clients", operationId: "preflightAppClients", description: "CORS preflight for the app client collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_app_client", operationId: "createAppClient", description: "Create an OAuth app client with login, logout and callback URLs.", body: "required", bodySchema: "PostAppClients" },
  { name: "delete_app_client", operationId: "deleteAppClient", description: "Delete an OAuth app client." },
  { name: "preflight_app_client", operationId: "preflightAppClient", description: "CORS preflight for a single app client.", body: "optional", bodySchema: "Empty" },
  { name: "update_app_client", operationId: "updateAppClient", description: "Update the name, description or URLs of an app client.", body: "required", bodySchema: "PatchAppClientId" },

  // ---- assets -----------------------------------------------------------
  { name: "list_assets", operationId: "listAssets", description: "List stored assets.", query: ["nextToken", "maxResults"] },
  { name: "preflight_assets", operationId: "preflightAssets", description: "CORS preflight for the asset collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_asset", operationId: "createAsset", description: "Create an asset from base64 content.", body: "required", bodySchema: "PostAssets" },
  { name: "delete_asset", operationId: "deleteAsset", description: "Delete an asset by id." },
  { name: "get_asset", operationId: "getAsset", description: "Fetch a single asset by id." },
  { name: "preflight_asset", operationId: "preflightAsset", description: "CORS preflight for a single asset.", body: "optional", bodySchema: "Empty" },
  { name: "update_asset", operationId: "updateAsset", description: "Update an asset's name, description or content.", body: "required", bodySchema: "PatchAssetId" },

  // ---- datasets ---------------------------------------------------------
  { name: "list_datasets", operationId: "listDatasets", description: "List datasets.", query: ["nextToken", "maxResults"] },
  { name: "preflight_datasets", operationId: "preflightDatasets", description: "CORS preflight for the dataset collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_dataset", operationId: "createDataset", description: "Create a dataset that groups documents for training.", body: "required", bodySchema: "PostDatasets" },
  { name: "delete_dataset", operationId: "deleteDataset", description: "Delete a dataset by id." },
  { name: "get_dataset", operationId: "getDataset", description: "Fetch a single dataset by id." },
  { name: "preflight_dataset", operationId: "preflightDataset", description: "CORS preflight for a single dataset.", body: "optional", bodySchema: "Empty" },
  { name: "update_dataset", operationId: "updateDataset", description: "Update a dataset's metadata, name or retention.", body: "required", bodySchema: "PatchDatasetId" },

  // ---- deploymentEnvironments ------------------------------------------
  { name: "list_deployment_environments", operationId: "listDeploymentEnvironments", description: "List the deployment environments available to the organization.", query: ["owner", "nextToken", "maxResults"] },
  { name: "preflight_deployment_environments", operationId: "preflightDeploymentEnvironments", description: "CORS preflight for the deployment environment collection.", body: "optional", bodySchema: "Empty" },
  { name: "get_deployment_environment", operationId: "getDeploymentEnvironment", description: "Fetch a deployment environment and its model deployment units." },
  { name: "preflight_deployment_environment", operationId: "preflightDeploymentEnvironment", description: "CORS preflight for a single deployment environment.", body: "optional", bodySchema: "Empty" },

  // ---- documents --------------------------------------------------------
  { name: "delete_documents", operationId: "deleteDocuments", description: "Bulk delete documents, optionally filtered by dataset or consent.", query: ["consentId", "datasetId", "nextToken", "maxResults"] },
  { name: "list_documents", operationId: "listDocuments", description: "List documents with filtering, pagination and sorting.", query: ["datasetId", "nextToken", "order", "documentId", "consentId", "maxResults", "sortBy"] },
  { name: "preflight_documents", operationId: "preflightDocuments", description: "CORS preflight for the document collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_document", operationId: "createDocument", description: "Upload a document (PDF, JPEG, PNG or TIFF) as base64 content.", body: "required", bodySchema: "PostDocuments" },
  { name: "delete_document", operationId: "deleteDocument", description: "Delete a document by id." },
  { name: "get_document", operationId: "getDocument", description: "Fetch a single document by id." },
  { name: "preflight_document", operationId: "preflightDocument", description: "CORS preflight for a single document.", body: "optional", bodySchema: "Empty" },
  { name: "update_document", operationId: "updateDocument", description: "Update a document's ground truth, metadata or dataset.", body: "required", bodySchema: "PatchDocumentId" },

  // ---- logs -------------------------------------------------------------
  { name: "list_logs", operationId: "listLogs", description: "List log entries across workflows and transitions.", query: ["workflowId", "nextToken", "order", "transitionExecutionId", "transitionId", "maxResults", "workflowExecutionId"] },
  { name: "preflight_logs", operationId: "preflightLogs", description: "CORS preflight for the log collection.", body: "optional", bodySchema: "Empty" },
  { name: "get_log", operationId: "getLog", description: "Fetch a single log entry with its events." },
  { name: "preflight_log", operationId: "preflightLog", description: "CORS preflight for a single log entry.", body: "optional", bodySchema: "Empty" },

  // ---- models -----------------------------------------------------------
  { name: "list_models", operationId: "listModels", description: "List extraction models.", query: ["owner", "nextToken", "maxResults"] },
  { name: "preflight_models", operationId: "preflightModels", description: "CORS preflight for the model collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_model", operationId: "createModel", description: "Create an extraction model with a field configuration.", body: "required", bodySchema: "PostModels" },
  { name: "delete_model", operationId: "deleteModel", description: "Delete a model by id." },
  { name: "get_model", operationId: "getModel", description: "Fetch a single model by id." },
  { name: "preflight_model", operationId: "preflightModel", description: "CORS preflight for a single model.", body: "optional", bodySchema: "Empty" },
  { name: "update_model", operationId: "updateModel", description: "Update a model's field configuration or preprocessing.", body: "required", bodySchema: "PatchModelId" },
  { name: "list_data_bundles", operationId: "listDataBundles", description: "List the data bundles of a model.", query: ["status", "nextToken", "maxResults"] },
  { name: "preflight_data_bundles", operationId: "preflightDataBundles", description: "CORS preflight for the data bundle collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_data_bundle", operationId: "createDataBundle", description: "Create a data bundle from one or more datasets.", body: "required", bodySchema: "PostDataBundles" },
  { name: "delete_data_bundle", operationId: "deleteDataBundle", description: "Delete a data bundle of a model." },
  { name: "preflight_data_bundle", operationId: "preflightDataBundle", description: "CORS preflight for a single data bundle.", body: "optional", bodySchema: "Empty" },
  { name: "update_data_bundle", operationId: "updateDataBundle", description: "Update a data bundle's name or description.", body: "required", bodySchema: "PatchDataBundleId" },
  { name: "list_trainings", operationId: "listTrainings", description: "List the trainings of a model.", query: ["status", "nextToken", "maxResults"] },
  { name: "preflight_trainings", operationId: "preflightTrainings", description: "CORS preflight for the training collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_training", operationId: "createTraining", description: "Start a training run for a model from data bundles.", body: "required", bodySchema: "PostTrainings" },
  { name: "preflight_training", operationId: "preflightTraining", description: "CORS preflight for a single training.", body: "optional", bodySchema: "Empty" },
  { name: "update_training", operationId: "updateTraining", description: "Update or cancel a training run.", body: "required", bodySchema: "PatchTrainingId" },

  // ---- organizations ----------------------------------------------------
  { name: "list_organizations", operationId: "listOrganizations", description: "List organizations.", query: ["nextToken", "maxResults"] },
  { name: "preflight_organizations", operationId: "preflightOrganizations", description: "CORS preflight for the organization collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_organization", operationId: "createOrganization", description: "Create a new organization.", body: "required", bodySchema: "PostOrganizations" },
  { name: "get_organization", operationId: "getOrganization", description: "Fetch an organization with its quotas and usage." },
  { name: "preflight_organization", operationId: "preflightOrganization", description: "CORS preflight for a single organization.", body: "optional", bodySchema: "Empty" },
  { name: "update_organization", operationId: "updateOrganization", description: "Update an organization's name, plan or payment method.", body: "required", bodySchema: "PatchOrganizationId" },

  // ---- paymentMethods ---------------------------------------------------
  { name: "list_payment_methods", operationId: "listPaymentMethods", description: "List payment methods.", query: ["nextToken", "maxResults"] },
  { name: "preflight_payment_methods", operationId: "preflightPaymentMethods", description: "CORS preflight for the payment method collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_payment_method", operationId: "createPaymentMethod", description: "Register a payment method backed by Stripe.", body: "required", bodySchema: "PostPaymentMethods" },
  { name: "delete_payment_method", operationId: "deletePaymentMethod", description: "Delete a payment method." },
  { name: "get_payment_method", operationId: "getPaymentMethod", description: "Fetch a single payment method by id." },
  { name: "preflight_payment_method", operationId: "preflightPaymentMethod", description: "CORS preflight for a single payment method.", body: "optional", bodySchema: "Empty" },
  { name: "update_payment_method", operationId: "updatePaymentMethod", description: "Update a payment method's name, description or setup intent.", body: "required", bodySchema: "PatchPaymentMethodId" },

  // ---- plans ------------------------------------------------------------
  { name: "list_plans", operationId: "listPlans", description: "List subscription plans.", query: ["owner", "nextToken", "maxResults"] },
  { name: "preflight_plans", operationId: "preflightPlans", description: "CORS preflight for the plan collection.", body: "optional", bodySchema: "Empty" },
  { name: "get_plan", operationId: "getPlan", description: "Fetch a single subscription plan by id." },
  { name: "preflight_plan", operationId: "preflightPlan", description: "CORS preflight for a single plan.", body: "optional", bodySchema: "Empty" },

  // ---- predictions ------------------------------------------------------
  { name: "list_predictions", operationId: "listPredictions", description: "List predictions.", query: ["nextToken", "maxResults", "sortBy", "order"] },
  { name: "preflight_predictions", operationId: "preflightPredictions", description: "CORS preflight for the prediction collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_prediction", operationId: "createPrediction", description: "Run a model over a document and return extracted fields.", body: "required", bodySchema: "PostPredictions" },

  // ---- profiles ---------------------------------------------------------
  { name: "get_profile", operationId: "getProfile", description: "Fetch a user profile by id." },
  { name: "preflight_profile", operationId: "preflightProfile", description: "CORS preflight for a single profile.", body: "optional", bodySchema: "Empty" },
  { name: "update_profile", operationId: "updateProfile", description: "Update a user profile.", body: "optional", bodySchema: "Profile" },

  // ---- secrets ----------------------------------------------------------
  { name: "list_secrets", operationId: "listSecrets", description: "List secrets (values are never returned).", query: ["nextToken", "maxResults"] },
  { name: "preflight_secrets", operationId: "preflightSecrets", description: "CORS preflight for the secret collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_secret", operationId: "createSecret", description: "Create a secret holding arbitrary key/value data.", body: "required", bodySchema: "PostSecrets" },
  { name: "delete_secret", operationId: "deleteSecret", description: "Delete a secret by id." },
  { name: "preflight_secret", operationId: "preflightSecret", description: "CORS preflight for a single secret.", body: "optional", bodySchema: "Empty" },
  { name: "update_secret", operationId: "updateSecret", description: "Update a secret's data, name or description.", body: "required", bodySchema: "PatchSecretId" },

  // ---- transitions ------------------------------------------------------
  { name: "list_transitions", operationId: "listTransitions", description: "List transitions.", query: ["transitionType", "nextToken", "maxResults"] },
  { name: "preflight_transitions", operationId: "preflightTransitions", description: "CORS preflight for the transition collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_transition", operationId: "createTransition", description: "Create a docker or manual transition.", body: "required", bodySchema: "PostTransitions" },
  { name: "delete_transition", operationId: "deleteTransition", description: "Delete a transition by id." },
  { name: "get_transition", operationId: "getTransition", description: "Fetch a single transition by id." },
  { name: "preflight_transition", operationId: "preflightTransition", description: "CORS preflight for a single transition.", body: "optional", bodySchema: "Empty" },
  { name: "update_transition", operationId: "updateTransition", description: "Update a transition's parameters, assets or schemas.", body: "required", bodySchema: "PatchTransitionId" },
  { name: "list_transition_executions", operationId: "listTransitionExecutions", description: "List executions of a transition.", query: ["nextToken", "order", "executionId", "status", "maxResults", "sortBy"] },
  { name: "preflight_transition_executions", operationId: "preflightTransitionExecutions", description: "CORS preflight for the transition execution collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_transition_execution", operationId: "createTransitionExecution", description: "Start an execution of a transition.", body: "required", bodySchema: "PostTransitionExecution" },
  { name: "get_transition_execution", operationId: "getTransitionExecution", description: "Fetch one execution of a transition." },
  { name: "preflight_transition_execution", operationId: "preflightTransitionExecution", description: "CORS preflight for a single transition execution.", body: "optional", bodySchema: "Empty" },
  { name: "update_transition_execution", operationId: "updateTransitionExecution", description: "Complete or reject a running transition execution.", body: "required", bodySchema: "PatchTransistionExecutionId" },
  { name: "preflight_heartbeats", operationId: "preflightHeartbeats", description: "CORS preflight for execution heartbeats.", body: "optional", bodySchema: "Empty" },
  { name: "create_heartbeat", operationId: "createHeartbeat", description: "Extend the lease of a running transition execution.", body: "required", bodySchema: "PostHeartbeats" },

  // ---- users ------------------------------------------------------------
  { name: "list_users", operationId: "listUsers", description: "List users.", query: ["nextToken", "maxResults"] },
  { name: "preflight_users", operationId: "preflightUsers", description: "CORS preflight for the user collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_user", operationId: "createUser", description: "Invite a user by email address.", body: "required", bodySchema: "PostUsers" },
  { name: "delete_user", operationId: "deleteUser", description: "Delete a user by id." },
  { name: "get_user", operationId: "getUser", description: "Fetch a single user by id." },
  { name: "preflight_user", operationId: "preflightUser", description: "CORS preflight for a single user.", body: "optional", bodySchema: "Empty" },
  { name: "update_user", operationId: "updateUser", description: "Update a user's name, avatar or metadata.", body: "required", bodySchema: "PatchUserId" },

  // ---- workflows --------------------------------------------------------
  { name: "list_workflows", operationId: "listWorkflows", description: "List workflows.", query: ["nextToken", "maxResults"] },
  { name: "preflight_workflows", operationId: "preflightWorkflows", description: "CORS preflight for the workflow collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_workflow", operationId: "createWorkflow", description: "Create a workflow from an ASL specification.", body: "required", bodySchema: "PostWorkflows" },
  { name: "delete_workflow", operationId: "deleteWorkflow", description: "Delete a workflow by id." },
  { name: "get_workflow", operationId: "getWorkflow", description: "Fetch a single workflow by id." },
  { name: "preflight_workflow", operationId: "preflightWorkflow", description: "CORS preflight for a single workflow.", body: "optional", bodySchema: "Empty" },
  { name: "update_workflow", operationId: "updateWorkflow", description: "Update a workflow's configuration or name.", body: "required", bodySchema: "PatchWorkflowId" },
  { name: "list_workflow_executions", operationId: "listWorkflowExecutions", description: "List executions of a workflow.", query: ["fromStartTime", "toStartTime", "nextToken", "order", "status", "maxResults", "sortBy"] },
  { name: "preflight_workflow_executions", operationId: "preflightWorkflowExecutions", description: "CORS preflight for the workflow execution collection.", body: "optional", bodySchema: "Empty" },
  { name: "create_workflow_execution", operationId: "createWorkflowExecution", description: "Start a workflow execution with an input payload.", body: "required", bodySchema: "PostWorkflowExecutions" },
  { name: "delete_workflow_execution", operationId: "deleteWorkflowExecution", description: "Delete a workflow execution." },
  { name: "get_workflow_execution", operationId: "getWorkflowExecution", description: "Fetch one execution of a workflow." },
  { name: "preflight_workflow_execution", operationId: "preflightWorkflowExecution", description: "CORS preflight for a single workflow execution.", body: "optional", bodySchema: "Empty" },
  { name: "update_workflow_execution", operationId: "updateWorkflowExecution", description: "Advance a workflow execution to the next transition.", body: "required", bodySchema: "PatchWorkflowExecutionId" },
];

function pathParameterNames(pathTemplate: string): string[] {
  return Array.from(pathTemplate.matchAll(/\{([^}]+)\}/g), (match) => match[1] as string);
}

function buildTool(spec: ToolSpec): McpTool {
  const [method, path] = OPERATIONS[spec.operationId];
  const pathNames = pathParameterNames(path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames) {
    const hint = PATH_PARAM_DESCRIPTIONS[name];
    shape[name] = z.string().min(1).describe(hint ?? `Path parameter ${name}`);
  }
  for (const queryName of spec.query ?? []) {
    const hint = QUERY_DESCRIPTIONS[queryName];
    shape[queryName] = z.string().optional().describe(hint ?? `Query parameter ${queryName}`);
  }
  if (spec.body) {
    const bodySchema = z
      .record(z.string(), z.unknown())
      .describe(`JSON request body matching the ${spec.bodySchema ?? "request"} schema`);
    shape.body = spec.body === "required" ? bodySchema : bodySchema.optional();
  }
  const inputSchema = z.object(shape).strict();
  return {
    name: spec.name,
    description: spec.description,
    method,
    path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (args: unknown, client: LucidtechClient): Promise<unknown> => {
      const input: Record<string, unknown> = inputSchema.parse(args);
      const pathParams: Record<string, string> = {};
      for (const name of pathNames) {
        pathParams[name] = String(input[name]);
      }
      const query: Record<string, string | undefined> = {};
      for (const queryName of spec.query ?? []) {
        const value = input[queryName];
        query[queryName] = typeof value === "string" ? value : undefined;
      }
      const body = input.body as JsonValue | undefined;
      return client.request(method, path, { pathParams, query, body });
    },
  };
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = TOOL_SPECS.map(buildTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: LucidtechClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
