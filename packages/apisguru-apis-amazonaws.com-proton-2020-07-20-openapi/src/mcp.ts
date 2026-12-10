import { z } from "zod";
import {
  ApiError,
  ProtonClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type JsonValue,
  type Query,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of AWS Proton. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** One OpenAPI operation, described declaratively. */
interface OpDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly queryParams?: readonly string[];
  readonly body?: boolean;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-proton-2020-07-20-openapi";
const SERVER_VERSION = "2020-07-20";
const LIST_QUERY = ["maxResults", "nextToken"] as const;
const TARGET_PREFIX = "/#X-Amz-Target=AwsProton20200720.";

/** Short human descriptions per Proton action, keyed by `operationId`. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  AcceptEnvironmentAccountConnection:
    "Accept an environment account connection request from another account.",
  CancelComponentDeployment: "Cancel an in-progress component deployment.",
  CancelEnvironmentDeployment: "Cancel an in-progress environment deployment.",
  CancelServiceInstanceDeployment: "Cancel an in-progress service instance deployment.",
  CancelServicePipelineDeployment: "Cancel an in-progress service pipeline deployment.",
  CreateComponent: "Create a component for an environment or service instance.",
  CreateEnvironment: "Deploy a new environment from an environment template.",
  CreateEnvironmentAccountConnection: "Create an environment account connection.",
  CreateEnvironmentTemplate: "Register a new environment template.",
  CreateEnvironmentTemplateVersion: "Publish a new environment template version.",
  CreateRepository: "Link a source repository to Proton.",
  CreateService: "Create a service from a service template.",
  CreateServiceInstance: "Create a service instance.",
  CreateServiceSyncConfig: "Create the Proton Ops file configuration for a service.",
  CreateServiceTemplate: "Register a new service template.",
  CreateServiceTemplateVersion: "Publish a new service template version.",
  CreateTemplateSyncConfig: "Enable template sync from a linked repository.",
  DeleteComponent: "Delete a component.",
  DeleteDeployment: "Delete a deployment.",
  DeleteEnvironment: "Delete an environment.",
  DeleteEnvironmentAccountConnection: "Delete an environment account connection.",
  DeleteEnvironmentTemplate: "Delete an environment template.",
  DeleteEnvironmentTemplateVersion: "Delete an environment template version.",
  DeleteRepository: "Unlink a repository from Proton.",
  DeleteService: "Delete a service together with its instances and pipeline.",
  DeleteServiceSyncConfig: "Delete the Proton Ops file configuration.",
  DeleteServiceTemplate: "Delete a service template.",
  DeleteServiceTemplateVersion: "Delete a service template version.",
  DeleteTemplateSyncConfig: "Delete a template sync configuration.",
  GetAccountSettings: "Read account-wide Proton settings.",
  GetComponent: "Read the detailed data of a component.",
  GetDeployment: "Read the detailed data of a deployment.",
  GetEnvironment: "Read the detailed data of an environment.",
  GetEnvironmentAccountConnection: "Read an environment account connection.",
  GetEnvironmentTemplate: "Read an environment template.",
  GetEnvironmentTemplateVersion: "Read an environment template version.",
  GetRepository: "Read a linked repository.",
  GetRepositorySyncStatus: "Read the sync status of a repository used for template sync.",
  GetResourcesSummary: "Read counts of Proton resources grouped by type.",
  GetService: "Read the detailed data of a service.",
  GetServiceInstance: "Read the detailed data of a service instance.",
  GetServiceInstanceSyncStatus: "Read the sync status of a service instance.",
  GetServiceSyncBlockerSummary: "Read the service sync blocker summary.",
  GetServiceSyncConfig: "Read the service sync configuration.",
  GetServiceTemplate: "Read a service template.",
  GetServiceTemplateVersion: "Read a service template version.",
  GetTemplateSyncConfig: "Read a template sync configuration.",
  GetTemplateSyncStatus: "Read the status of a template sync.",
  ListComponentOutputs: "List the IaC outputs of a component.",
  ListComponentProvisionedResources: "List the provisioned resources of a component.",
  ListComponents: "List components with summary data.",
  ListDeployments: "List deployments, optionally filtered by environment or service.",
  ListEnvironmentAccountConnections: "List environment account connections.",
  ListEnvironmentOutputs: "List the IaC outputs of an environment.",
  ListEnvironmentProvisionedResources: "List the provisioned resources of an environment.",
  ListEnvironmentTemplateVersions: "List the major or minor versions of an environment template.",
  ListEnvironmentTemplates: "List environment templates.",
  ListEnvironments: "List environments with detail data summaries.",
  ListRepositories: "List linked repositories.",
  ListRepositorySyncDefinitions: "List repository sync definitions.",
  ListServiceInstanceOutputs: "List the IaC outputs of a service instance.",
  ListServiceInstanceProvisionedResources:
    "List the provisioned resources of a service instance.",
  ListServiceInstances: "List service instances with summary data.",
  ListServicePipelineOutputs: "List the IaC outputs of a service pipeline.",
  ListServicePipelineProvisionedResources:
    "List the provisioned resources of a service pipeline.",
  ListServiceTemplateVersions: "List the major or minor versions of a service template.",
  ListServiceTemplates: "List service templates.",
  ListServices: "List services with summaries of detail data.",
  ListTagsForResource: "List the tags of a Proton resource.",
  NotifyResourceDeploymentStatusChange:
    "Report a provisioned resource status change for self-managed provisioning.",
  RejectEnvironmentAccountConnection: "Reject an environment account connection request.",
  TagResource: "Tag a Proton resource.",
  UntagResource: "Remove tags from a Proton resource.",
  UpdateAccountSettings: "Update account-wide Proton settings.",
  UpdateComponent: "Update a component.",
  UpdateEnvironment: "Update an environment.",
  UpdateEnvironmentAccountConnection: "Update an environment account connection.",
  UpdateEnvironmentTemplate: "Update an environment template.",
  UpdateEnvironmentTemplateVersion: "Update an environment template version.",
  UpdateService: "Edit a service description or spec.",
  UpdateServiceInstance: "Update a service instance.",
  UpdateServicePipeline: "Update the service pipeline.",
  UpdateServiceSyncBlocker: "Resolve a service sync blocker.",
  UpdateServiceSyncConfig: "Update the Proton Ops file configuration.",
  UpdateServiceTemplate: "Update a service template.",
  UpdateServiceTemplateVersion: "Update a service template version.",
  UpdateTemplateSyncConfig: "Update a template sync configuration.",
};

/** Actions whose OpenAPI operation also declares `maxResults`/`nextToken` query parameters. */
const QUERY_OPERATIONS = new Set<string>([
  "ListComponentOutputs",
  "ListComponentProvisionedResources",
  "ListComponents",
  "ListDeployments",
  "ListEnvironmentAccountConnections",
  "ListEnvironmentOutputs",
  "ListEnvironmentProvisionedResources",
  "ListEnvironmentTemplateVersions",
  "ListEnvironmentTemplates",
  "ListEnvironments",
  "ListRepositories",
  "ListRepositorySyncDefinitions",
  "ListServiceInstanceOutputs",
  "ListServiceInstanceProvisionedResources",
  "ListServiceInstances",
  "ListServicePipelineOutputs",
  "ListServicePipelineProvisionedResources",
  "ListServiceTemplateVersions",
  "ListServiceTemplates",
  "ListServices",
  "ListTagsForResource",
]);

/** Every `(METHOD, path)` pair of the Proton OpenAPI document. */
const OPS: readonly OpDef[] = SDK_ENDPOINTS.map((endpoint) => {
  const operationId = endpoint.operationId;
  const description = DESCRIPTIONS[operationId];
  if (description === undefined) {
    throw new Error(`Missing Proton description for operation ${operationId}`);
  }
  return {
    operationId,
    method: endpoint.method,
    path: endpoint.path,
    description,
    queryParams: QUERY_OPERATIONS.has(operationId) ? LIST_QUERY : undefined,
    body: true,
  };
});

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function buildSchema(op: OpDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    body: z
      .record(z.unknown())
      .describe(`JSON request body for ${op.operationId} (the action input)`),
  };
  for (const name of op.queryParams ?? []) {
    shape[name] =
      name === "maxResults"
        ? z.number().int().min(0).optional().describe("Pagination limit")
        : z.string().optional().describe("Pagination token");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "null" : typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toQuery(op: OpDef, data: Record<string, unknown>): Query {
  const out: Record<string, QueryValue> = {};
  for (const name of op.queryParams ?? []) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number") {
      out[name] = value;
    }
  }
  return out;
}

function toBody(data: Record<string, unknown>): JsonValue {
  return (data.body ?? {}) as JsonValue;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ProtonClient): readonly McpTool[] {
  return OPS.map((op) => {
    const schema = buildSchema(op);
    return {
      name: snakeCase(op.operationId),
      description: `${op.description} (${op.method} ${op.path})`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as Record<string, unknown>;
        try {
          const result = await client.invoke(op.method, op.path, {
            query: toQuery(op, data),
            body: toBody(data),
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProtonClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProtonClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProtonClient());

export { TARGET_PREFIX };

export type { ClientOptions };
