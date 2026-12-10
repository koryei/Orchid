import { z } from "zod";
import {
  CloudBuildClient,
  type CancelOperationRequest,
  type ClientOptions,
  type CommonQuery,
  type Empty,
  type ListWorkerPoolsResponse,
  type WorkerPool,
} from "./client.js";

const CommonQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().optional().describe("JSONP callback name."),
    fields: z.string().optional().describe("Selector specifying which fields to include."),
    key: z.string().optional().describe("API key for the Google Cloud project."),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
    quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller."),
    uploadType: z.string().optional().describe("Legacy upload protocol for media uploads."),
    upload_protocol: z.string().optional().describe("Upload protocol for media uploads."),
  })
  .strict();

const WorkerPoolSchema = z
  .object({
    createTime: z.string().optional(),
    deleteTime: z.string().optional(),
    name: z.string().optional(),
    projectId: z.string().optional(),
    regions: z.array(z.string()).optional(),
    serviceAccountEmail: z.string().optional(),
    status: z.string().optional(),
    updateTime: z.string().optional(),
    workerConfig: z
      .object({
        diskSizeGb: z.string().optional(),
        machineType: z.string().optional(),
        network: z
          .object({
            network: z.string().optional(),
            projectId: z.string().optional(),
            subnetwork: z.string().optional(),
          })
          .strict()
          .optional(),
        tag: z.string().optional(),
      })
      .strict()
      .optional(),
    workerCount: z.string().optional(),
  })
  .strict();

export const DeleteWorkerPoolInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        'Resource name, e.g. "projects/project-1/workerPools/workerpool-name" or an operation name.'
      ),
    query: CommonQuerySchema.optional(),
  })
  .strict();

export const GetWorkerPoolInput = z
  .object({
    name: z.string().min(1).describe("The name of the WorkerPool to fetch."),
    query: CommonQuerySchema.optional(),
  })
  .strict();

export const PatchWorkerPoolInput = z
  .object({
    name: z.string().min(1).describe("The name of the WorkerPool to update."),
    body: WorkerPoolSchema.describe("WorkerPool fields to apply to the resource."),
    query: CommonQuerySchema.optional(),
  })
  .strict();

export const CancelOperationInput = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be cancelled."),
    body: z
      .object({})
      .strict()
      .optional()
      .describe("The request message for Operations.CancelOperation."),
    query: CommonQuerySchema.optional(),
  })
  .strict();

export const ListWorkerPoolsInput = z
  .object({
    parent: z.string().min(1).describe("ID of the parent project."),
    query: CommonQuerySchema.optional(),
  })
  .strict();

export const CreateWorkerPoolInput = z
  .object({
    parent: z.string().min(1).describe("ID of the parent project."),
    body: WorkerPoolSchema.describe("The WorkerPool to create."),
    query: CommonQuerySchema.optional(),
  })
  .strict();

export type DeleteWorkerPoolInput = z.infer<typeof DeleteWorkerPoolInput>;
export type GetWorkerPoolInput = z.infer<typeof GetWorkerPoolInput>;
export type PatchWorkerPoolInput = z.infer<typeof PatchWorkerPoolInput>;
export type CancelOperationInput = z.infer<typeof CancelOperationInput>;
export type ListWorkerPoolsInput = z.infer<typeof ListWorkerPoolsInput>;
export type CreateWorkerPoolInput = z.infer<typeof CreateWorkerPoolInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

function makeClient(options: ClientOptions): CloudBuildClient {
  return new CloudBuildClient(options);
}

export function createDeleteWorkerPoolTool(
  options: ClientOptions = {}
): McpTool<DeleteWorkerPoolInput, Empty> {
  return {
    name: "delete_worker_pool",
    description: "Deletes a WorkerPool by its project ID and WorkerPool name.",
    method: "DELETE",
    path: "/v1alpha1/{name}",
    operationId: "cloudbuild.projects.workerPools.delete",
    inputSchema: DeleteWorkerPoolInput,
    handler: async (input) => {
      const parsed = DeleteWorkerPoolInput.parse(input);
      return makeClient(options).deleteWorkerPool(parsed.name, parsed.query as CommonQuery);
    },
  };
}

export function createGetWorkerPoolTool(
  options: ClientOptions = {}
): McpTool<GetWorkerPoolInput, WorkerPool> {
  return {
    name: "get_worker_pool",
    description: "Returns information about a WorkerPool.",
    method: "GET",
    path: "/v1alpha1/{name}",
    operationId: "cloudbuild.projects.workerPools.get",
    inputSchema: GetWorkerPoolInput,
    handler: async (input) => {
      const parsed = GetWorkerPoolInput.parse(input);
      return makeClient(options).getWorkerPool(parsed.name, parsed.query as CommonQuery);
    },
  };
}

export function createPatchWorkerPoolTool(
  options: ClientOptions = {}
): McpTool<PatchWorkerPoolInput, WorkerPool> {
  return {
    name: "patch_worker_pool",
    description: "Updates the mutable fields of an existing WorkerPool.",
    method: "PATCH",
    path: "/v1alpha1/{name}",
    operationId: "cloudbuild.projects.workerPools.patch",
    inputSchema: PatchWorkerPoolInput,
    handler: async (input) => {
      const parsed = PatchWorkerPoolInput.parse(input);
      return makeClient(options).patchWorkerPool(
        parsed.name,
        parsed.body as WorkerPool,
        parsed.query as CommonQuery
      );
    },
  };
}

export function createCancelOperationTool(
  options: ClientOptions = {}
): McpTool<CancelOperationInput, Empty> {
  return {
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running Cloud Build operation.",
    method: "POST",
    path: "/v1alpha1/{name}:cancel",
    operationId: "cloudbuild.projects.locations.operations.cancel",
    inputSchema: CancelOperationInput,
    handler: async (input) => {
      const parsed = CancelOperationInput.parse(input);
      return makeClient(options).cancelOperation(
        parsed.name,
        (parsed.body ?? {}) as CancelOperationRequest,
        parsed.query as CommonQuery
      );
    },
  };
}

export function createListWorkerPoolsTool(
  options: ClientOptions = {}
): McpTool<ListWorkerPoolsInput, ListWorkerPoolsResponse> {
  return {
    name: "list_worker_pools",
    description: "Lists the WorkerPools defined for a project.",
    method: "GET",
    path: "/v1alpha1/{parent}/workerPools",
    operationId: "cloudbuild.projects.workerPools.list",
    inputSchema: ListWorkerPoolsInput,
    handler: async (input) => {
      const parsed = ListWorkerPoolsInput.parse(input);
      return makeClient(options).listWorkerPools(parsed.parent, parsed.query as CommonQuery);
    },
  };
}

export function createCreateWorkerPoolTool(
  options: ClientOptions = {}
): McpTool<CreateWorkerPoolInput, WorkerPool> {
  return {
    name: "create_worker_pool",
    description: "Creates a WorkerPool to run builds and returns the new worker pool.",
    method: "POST",
    path: "/v1alpha1/{parent}/workerPools",
    operationId: "cloudbuild.projects.workerPools.create",
    inputSchema: CreateWorkerPoolInput,
    handler: async (input) => {
      const parsed = CreateWorkerPoolInput.parse(input);
      return makeClient(options).createWorkerPool(
        parsed.parent,
        parsed.body as WorkerPool,
        parsed.query as CommonQuery
      );
    },
  };
}

export type CloudBuildTool =
  | McpTool<DeleteWorkerPoolInput, Empty>
  | McpTool<GetWorkerPoolInput, WorkerPool>
  | McpTool<PatchWorkerPoolInput, WorkerPool>
  | McpTool<CancelOperationInput, Empty>
  | McpTool<ListWorkerPoolsInput, ListWorkerPoolsResponse>
  | McpTool<CreateWorkerPoolInput, WorkerPool>;

export const MCP_TOOLS: readonly CloudBuildTool[] = [
  createDeleteWorkerPoolTool(),
  createGetWorkerPoolTool(),
  createPatchWorkerPoolTool(),
  createCancelOperationTool(),
  createListWorkerPoolsTool(),
  createCreateWorkerPoolTool(),
];

export function findTool(name: string): CloudBuildTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
