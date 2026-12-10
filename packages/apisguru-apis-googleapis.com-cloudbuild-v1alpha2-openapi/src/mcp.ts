import { z } from "zod";
import {
  CloudBuildClient,
  type CancelOperationRequest,
  type ClientOptions,
  type EmptyResponse,
  type ListWorkerPoolsResponse,
  type WorkerPool,
} from "./client.js";

export interface McpInputSchema {
  safeParse: (input: unknown) => { success: boolean };
  parse: (input: unknown) => unknown;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: McpInputSchema;
  readonly handler: (input: unknown) => Promise<unknown>;
}

const commonParamsShape = {
  accessToken: z.string().min(1).optional().describe("OAuth access token supplied as the access_token query parameter."),
  apiKey: z.string().min(1).optional().describe("API key identifying the Google Cloud project."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector ($.xgafv)."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
  quotaUser: z.string().min(1).optional().describe("Arbitrary string used for quota purposes."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media, such as raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const networkConfigSchema = z
  .object({
    peeredNetwork: z.string().optional().describe("VPC network the workers are peered to."),
  })
  .strict();

const workerConfigSchema = z
  .object({
    diskSizeGb: z.string().optional().describe("Disk size attached to the worker, in GB."),
    machineType: z.string().optional().describe("Machine type of the worker, such as n1-standard-1."),
  })
  .strict();

const workerPoolSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the WorkerPool."),
    region: z.string().optional().describe("Region where the WorkerPool runs."),
    state: z.string().optional().describe("Output only WorkerPool state."),
    createTime: z.string().optional().describe("Output only creation timestamp."),
    updateTime: z.string().optional().describe("Output only update timestamp."),
    deleteTime: z.string().optional().describe("Output only deletion timestamp."),
    networkConfig: networkConfigSchema.optional().describe("Network configuration for the WorkerPool."),
    workerConfig: workerConfigSchema.optional().describe("Worker configuration for the WorkerPool."),
  })
  .passthrough();

const cancelOperationRequestSchema = z
  .object({})
  .passthrough()
  .describe("The request message for Operations.CancelOperation.");

export const GetWorkerPoolInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required. The name of the WorkerPool to retrieve. Format: projects/{project}/workerPools/{workerPool}",
      ),
    ...commonParamsShape,
  })
  .strict();
export type GetWorkerPoolInput = z.infer<typeof GetWorkerPoolInput>;

export const DeleteWorkerPoolInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. The name of the WorkerPool to delete. Format: projects/{project}/workerPools/{workerPool}"),
    ...commonParamsShape,
  })
  .strict();
export type DeleteWorkerPoolInput = z.infer<typeof DeleteWorkerPoolInput>;

export const UpdateWorkerPoolInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Output only. The resource name of the WorkerPool. Format: projects/{project_id}/workerPools/{worker_pool_id}"),
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("A mask specifying which fields in WorkerPool should be updated."),
    body: workerPoolSchema.optional().describe("The WorkerPool resource to apply to the given name."),
    ...commonParamsShape,
  })
  .strict();
export type UpdateWorkerPoolInput = z.infer<typeof UpdateWorkerPoolInput>;

export const CancelOperationInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. The name of the operation resource to be cancelled."),
    body: cancelOperationRequestSchema.optional().describe("Optional CancelOperationRequest payload."),
    ...commonParamsShape,
  })
  .strict();
export type CancelOperationInput = z.infer<typeof CancelOperationInput>;

export const ListWorkerPoolsInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. The parent owning this collection of WorkerPools. Format: projects/{project}"),
    ...commonParamsShape,
  })
  .strict();
export type ListWorkerPoolsInput = z.infer<typeof ListWorkerPoolsInput>;

export const CreateWorkerPoolInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. The parent resource where the WorkerPool will be created. Format: projects/{project}"),
    workerPoolId: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Required. Immutable. The ID to use for the WorkerPool, which becomes the final component of the resource name.",
      ),
    body: workerPoolSchema.optional().describe("The WorkerPool resource to create."),
    ...commonParamsShape,
  })
  .strict();
export type CreateWorkerPoolInput = z.infer<typeof CreateWorkerPoolInput>;

export function createGetWorkerPoolTool(options: ClientOptions = {}): McpTool {
  return {
    name: "cloudbuild_worker_pools_get",
    description: "Returns details of a Cloud Build WorkerPool, including its region, state and network configuration.",
    method: "GET",
    path: "/v1alpha2/{name}",
    operationId: "cloudbuild.projects.workerPools.get",
    inputSchema: GetWorkerPoolInput,
    handler: async (input: unknown): Promise<WorkerPool> => {
      const parsed = GetWorkerPoolInput.parse(input);
      return new CloudBuildClient(options).getWorkerPool(parsed);
    },
  };
}

export function createDeleteWorkerPoolTool(options: ClientOptions = {}): McpTool {
  return {
    name: "cloudbuild_worker_pools_delete",
    description: "Deletes a Cloud Build WorkerPool by its fully qualified resource name.",
    method: "DELETE",
    path: "/v1alpha2/{name}",
    operationId: "cloudbuild.projects.workerPools.delete",
    inputSchema: DeleteWorkerPoolInput,
    handler: async (input: unknown): Promise<EmptyResponse> => {
      const parsed = DeleteWorkerPoolInput.parse(input);
      return new CloudBuildClient(options).deleteWorkerPool(parsed);
    },
  };
}

export function createUpdateWorkerPoolTool(options: ClientOptions = {}): McpTool {
  return {
    name: "cloudbuild_worker_pools_update",
    description: "Updates a Cloud Build WorkerPool, optionally restricting the change with an update mask.",
    method: "PATCH",
    path: "/v1alpha2/{name}",
    operationId: "cloudbuild.projects.workerPools.patch",
    inputSchema: UpdateWorkerPoolInput,
    handler: async (input: unknown): Promise<WorkerPool> => {
      const parsed = UpdateWorkerPoolInput.parse(input);
      return new CloudBuildClient(options).updateWorkerPool({
        name: parsed.name,
        updateMask: parsed.updateMask,
        body: parsed.body,
        accessToken: parsed.accessToken,
        apiKey: parsed.apiKey,
        xgafv: parsed.xgafv,
        alt: parsed.alt,
        callback: parsed.callback,
        fields: parsed.fields,
        oauthToken: parsed.oauthToken,
        prettyPrint: parsed.prettyPrint,
        quotaUser: parsed.quotaUser,
        uploadProtocol: parsed.uploadProtocol,
        uploadType: parsed.uploadType,
      });
    },
  };
}

export function createCancelOperationTool(options: ClientOptions = {}): McpTool {
  return {
    name: "cloudbuild_operations_cancel",
    description:
      "Starts asynchronous cancellation on a long-running Cloud Build operation and returns an empty response.",
    method: "POST",
    path: "/v1alpha2/{name}:cancel",
    operationId: "cloudbuild.projects.locations.operations.cancel",
    inputSchema: CancelOperationInput,
    handler: async (input: unknown): Promise<EmptyResponse> => {
      const parsed = CancelOperationInput.parse(input);
      const body: CancelOperationRequest | undefined = parsed.body;
      return new CloudBuildClient(options).cancelOperation({
        name: parsed.name,
        body,
        accessToken: parsed.accessToken,
        apiKey: parsed.apiKey,
        xgafv: parsed.xgafv,
        alt: parsed.alt,
        callback: parsed.callback,
        fields: parsed.fields,
        oauthToken: parsed.oauthToken,
        prettyPrint: parsed.prettyPrint,
        quotaUser: parsed.quotaUser,
        uploadProtocol: parsed.uploadProtocol,
        uploadType: parsed.uploadType,
      });
    },
  };
}

export function createListWorkerPoolsTool(options: ClientOptions = {}): McpTool {
  return {
    name: "cloudbuild_worker_pools_list",
    description: "Lists the Cloud Build WorkerPools owned by a project.",
    method: "GET",
    path: "/v1alpha2/{parent}/workerPools",
    operationId: "cloudbuild.projects.workerPools.list",
    inputSchema: ListWorkerPoolsInput,
    handler: async (input: unknown): Promise<ListWorkerPoolsResponse> => {
      const parsed = ListWorkerPoolsInput.parse(input);
      return new CloudBuildClient(options).listWorkerPools(parsed);
    },
  };
}

export function createCreateWorkerPoolTool(options: ClientOptions = {}): McpTool {
  return {
    name: "cloudbuild_worker_pools_create",
    description: "Creates a Cloud Build WorkerPool that runs builds on private infrastructure.",
    method: "POST",
    path: "/v1alpha2/{parent}/workerPools",
    operationId: "cloudbuild.projects.workerPools.create",
    inputSchema: CreateWorkerPoolInput,
    handler: async (input: unknown): Promise<WorkerPool> => {
      const parsed = CreateWorkerPoolInput.parse(input);
      return new CloudBuildClient(options).createWorkerPool({
        parent: parsed.parent,
        workerPoolId: parsed.workerPoolId,
        body: parsed.body,
        accessToken: parsed.accessToken,
        apiKey: parsed.apiKey,
        xgafv: parsed.xgafv,
        alt: parsed.alt,
        callback: parsed.callback,
        fields: parsed.fields,
        oauthToken: parsed.oauthToken,
        prettyPrint: parsed.prettyPrint,
        quotaUser: parsed.quotaUser,
        uploadProtocol: parsed.uploadProtocol,
        uploadType: parsed.uploadType,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  createDeleteWorkerPoolTool(),
  createGetWorkerPoolTool(),
  createUpdateWorkerPoolTool(),
  createCancelOperationTool(),
  createListWorkerPoolsTool(),
  createCreateWorkerPoolTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
