import { z } from "zod";
import { BatchAIClient, SDK_ENDPOINTS, assertNoPrototypePollution, redactSecrets, type ClientOptions } from "./client.js";
import {
  BODY_PARAMS,
  EXTRA_PARAMS,
  PAGED_PARAMS,
  PATH_PARAMS,
  clusterCreateParametersSchema,
  clusterUpdateParametersSchema,
  fileServerCreateParametersSchema,
  jobCreateParametersSchema,
} from "./schemas.js";

export {
  clusterCreateParametersSchema,
  clusterUpdateParametersSchema,
  fileServerCreateParametersSchema,
  jobCreateParametersSchema,
};

export type ToolInput = Record<string, unknown>;

const MAX_INPUT_BYTES = 256 * 1024;

function snake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function shapeFor(operationId: string, path: string, method: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = PATH_PARAMS[name] ?? z.string().min(1).max(1024);
  }
  if (method === "GET" && (operationId.endsWith("_List") || operationId.endsWith("ByResourceGroup"))) {
    Object.assign(shape, PAGED_PARAMS);
  }
  Object.assign(shape, EXTRA_PARAMS[operationId] ?? {});
  const body = BODY_PARAMS[operationId];
  if (body) {
    shape.body = body;
  }
  return shape;
}

function inputFor(operationId: string): z.ZodType<ToolInput> {
  const route = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!route) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return z.object(shapeFor(operationId, route.path, route.method)).strict();
}

/**
 * Validates untrusted tool input: size bound first (denial of service),
 * then the prototype-pollution guard, then the strict Zod schema.
 */
export function parseToolInput(schema: z.ZodType<ToolInput>, input: unknown): ToolInput {
  const text = JSON.stringify(input ?? {});
  if (text !== undefined && text.length > MAX_INPUT_BYTES) {
    throw new Error("Tool input exceeds the maximum allowed size");
  }
  assertNoPrototypePollution(input);
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(redactSecrets(`Invalid tool input: ${result.error.issues[0]?.message ?? "validation failed"}`));
  }
  return result.data;
}

export const OperationsListInput = inputFor("Operations_List");
export const ClustersListInput = inputFor("Clusters_List");
export const FileServersListInput = inputFor("FileServers_List");
export const JobsListInput = inputFor("Jobs_List");
export const UsageListInput = inputFor("Usage_List");
export const ClustersListByResourceGroupInput = inputFor("Clusters_ListByResourceGroup");
export const ClustersDeleteInput = inputFor("Clusters_Delete");
export const ClustersGetInput = inputFor("Clusters_Get");
export const ClustersUpdateInput = inputFor("Clusters_Update");
export const ClustersCreateInput = inputFor("Clusters_Create");
export const ClustersListRemoteLoginInformationInput = inputFor("Clusters_ListRemoteLoginInformation");
export const FileServersListByResourceGroupInput = inputFor("FileServers_ListByResourceGroup");
export const FileServersDeleteInput = inputFor("FileServers_Delete");
export const FileServersGetInput = inputFor("FileServers_Get");
export const FileServersCreateInput = inputFor("FileServers_Create");
export const JobsListByResourceGroupInput = inputFor("Jobs_ListByResourceGroup");
export const JobsDeleteInput = inputFor("Jobs_Delete");
export const JobsGetInput = inputFor("Jobs_Get");
export const JobsCreateInput = inputFor("Jobs_Create");
export const JobsListOutputFilesInput = inputFor("Jobs_ListOutputFiles");
export const JobsListRemoteLoginInformationInput = inputFor("Jobs_ListRemoteLoginInformation");
export const JobsTerminateInput = inputFor("Jobs_Terminate");

export const inputByOperation: Record<string, z.ZodType<ToolInput>> = {
  Operations_List: OperationsListInput,
  Clusters_List: ClustersListInput,
  FileServers_List: FileServersListInput,
  Jobs_List: JobsListInput,
  Usage_List: UsageListInput,
  Clusters_ListByResourceGroup: ClustersListByResourceGroupInput,
  Clusters_Delete: ClustersDeleteInput,
  Clusters_Get: ClustersGetInput,
  Clusters_Update: ClustersUpdateInput,
  Clusters_Create: ClustersCreateInput,
  Clusters_ListRemoteLoginInformation: ClustersListRemoteLoginInformationInput,
  FileServers_ListByResourceGroup: FileServersListByResourceGroupInput,
  FileServers_Delete: FileServersDeleteInput,
  FileServers_Get: FileServersGetInput,
  FileServers_Create: FileServersCreateInput,
  Jobs_ListByResourceGroup: JobsListByResourceGroupInput,
  Jobs_Delete: JobsDeleteInput,
  Jobs_Get: JobsGetInput,
  Jobs_Create: JobsCreateInput,
  Jobs_ListOutputFiles: JobsListOutputFilesInput,
  Jobs_ListRemoteLoginInformation: JobsListRemoteLoginInformationInput,
  Jobs_Terminate: JobsTerminateInput,
};

const RESULT_OVERRIDES: Record<string, () => unknown> = {
  Clusters_Delete: () => ({ deleted: true }),
  FileServers_Delete: () => ({ deleted: true }),
  Jobs_Delete: () => ({ deleted: true }),
  Jobs_Terminate: () => ({ terminated: true }),
};

export function createTools(options: ClientOptions = {}): McpTool<ToolInput, unknown>[] {
  const client = new BatchAIClient(options);
  return SDK_ENDPOINTS.map((route) => {
    const inputSchema = inputByOperation[route.operationId] ?? z.object({}).strict();
    return {
      name: `batchai_${route.operationId.split("_").map(snake).join("_")}`,
      description: `Azure Batch AI ${route.operationId.replace(/_/g, " ")} (${route.method} ${route.path}).`,
      method: route.method,
      path: route.path,
      operationId: route.operationId,
      inputSchema,
      handler: async (input: ToolInput): Promise<unknown> => {
        const parsed = parseToolInput(inputSchema, input);
        const result = await client.exec(route.operationId, parsed);
        const override = RESULT_OVERRIDES[route.operationId];
        return override ? override() : result;
      },
    };
  });
}

export const MCP_TOOLS: readonly McpTool<ToolInput, unknown>[] = createTools();

export function findTool(name: string): McpTool<ToolInput, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
