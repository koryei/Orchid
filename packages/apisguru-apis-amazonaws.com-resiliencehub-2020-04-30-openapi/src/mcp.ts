import { z } from "zod";
import {
  ResilienceHubApiError,
  ResilienceHubClient,
  SDK_ENDPOINTS,
  createClient,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of AWS Resilience Hub. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi";
const SERVER_VERSION = "0.0.1";

const jsonValue: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ])
);

const bodySchema = z.record(jsonValue).optional();
const querySchema = z.record(jsonValue).optional();

const bodyToolSchema = z.object({ body: bodySchema }).strict();
const taggedToolSchema = z.object({ resourceArn: z.string().min(1), body: bodySchema }).strict();
const untagToolSchema = z
  .object({
    resourceArn: z.string().min(1),
    tagKeys: z.array(z.string().min(1)).min(1),
  })
  .strict();

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ResilienceHubApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function asBody(value: unknown): JsonObject {
  return (value ?? {}) as JsonObject;
}

function asQuery(value: unknown): Record<string, unknown> {
  return (value ?? {}) as Record<string, unknown>;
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

/** Schema and executor for one operation, specialised for path-parameterised routes. */
interface ToolBinding {
  readonly schema: z.ZodTypeAny;
  readonly execute: (client: ResilienceHubClient, input: unknown) => Promise<unknown>;
}

const listTagsBinding: ToolBinding = {
  schema: taggedToolSchema,
  execute: (client, input) => {
    const parsed = taggedToolSchema.parse(input);
    return client.listTagsForResource(parsed.resourceArn);
  },
};

const tagBinding: ToolBinding = {
  schema: taggedToolSchema,
  execute: (client, input) => {
    const parsed = taggedToolSchema.parse(input);
    return client.tagResource(parsed.resourceArn, asBody(parsed.body));
  },
};

const untagBinding: ToolBinding = {
  schema: untagToolSchema,
  execute: (client, input) => {
    const parsed = untagToolSchema.parse(input);
    return client.untagResource(parsed.resourceArn, parsed.tagKeys);
  },
};

function defaultBinding(operationId: string, method: string): ToolBinding {
  if (method === "GET") {
    return {
      schema: z.object({ query: querySchema }).strict(),
      execute: (client, input) => {
        const parsed = z.object({ query: querySchema }).strict().parse(input);
        return dispatch(client, operationId, asBody(parsed.query));
      },
    };
  }
  return {
    schema: bodyToolSchema,
    execute: (client, input) => {
      const parsed = bodyToolSchema.parse(input);
      return dispatch(client, operationId, asBody(parsed.body));
    },
  };
}

function bindingFor(operationId: string, method: string): ToolBinding {
  if (operationId === "ListTagsForResource") {
    return listTagsBinding;
  }
  if (operationId === "TagResource") {
    return tagBinding;
  }
  if (operationId === "UntagResource") {
    return untagBinding;
  }
  return defaultBinding(operationId, method);
}

/**
 * Executes one operation on the client.
 *
 * Body-only operations share the same call shape, so the operation identifier
 * selects the method through a lookup table of bound closures.
 */
function dispatch(
  client: ResilienceHubClient,
  operationId: string,
  payload: JsonObject
): Promise<unknown> {
  switch (operationId) {
    case "AddDraftAppVersionResourceMappings":
      return client.addDraftAppVersionResourceMappings(payload);
    case "BatchUpdateRecommendationStatus":
      return client.batchUpdateRecommendationStatus(payload);
    case "CreateApp":
      return client.createApp(payload);
    case "CreateAppVersionAppComponent":
      return client.createAppVersionAppComponent(payload);
    case "CreateAppVersionResource":
      return client.createAppVersionResource(payload);
    case "CreateRecommendationTemplate":
      return client.createRecommendationTemplate(payload);
    case "CreateResiliencyPolicy":
      return client.createResiliencyPolicy(payload);
    case "DeleteApp":
      return client.deleteApp(payload);
    case "DeleteAppAssessment":
      return client.deleteAppAssessment(payload);
    case "DeleteAppInputSource":
      return client.deleteAppInputSource(payload);
    case "DeleteAppVersionAppComponent":
      return client.deleteAppVersionAppComponent(payload);
    case "DeleteAppVersionResource":
      return client.deleteAppVersionResource(payload);
    case "DeleteRecommendationTemplate":
      return client.deleteRecommendationTemplate(payload);
    case "DeleteResiliencyPolicy":
      return client.deleteResiliencyPolicy(payload);
    case "DescribeApp":
      return client.describeApp(payload);
    case "DescribeAppAssessment":
      return client.describeAppAssessment(payload);
    case "DescribeAppVersion":
      return client.describeAppVersion(payload);
    case "DescribeAppVersionAppComponent":
      return client.describeAppVersionAppComponent(payload);
    case "DescribeAppVersionResource":
      return client.describeAppVersionResource(payload);
    case "DescribeAppVersionResourcesResolutionStatus":
      return client.describeAppVersionResourcesResolutionStatus(payload);
    case "DescribeAppVersionTemplate":
      return client.describeAppVersionTemplate(payload);
    case "DescribeDraftAppVersionResourcesImportStatus":
      return client.describeDraftAppVersionResourcesImportStatus(payload);
    case "DescribeResiliencyPolicy":
      return client.describeResiliencyPolicy(payload);
    case "ImportResourcesToDraftAppVersion":
      return client.importResourcesToDraftAppVersion(payload);
    case "ListAlarmRecommendations":
      return client.listAlarmRecommendations(payload);
    case "ListAppAssessmentComplianceDrifts":
      return client.listAppAssessmentComplianceDrifts(payload);
    case "ListAppAssessments":
      return client.listAppAssessments(payload);
    case "ListAppComponentCompliances":
      return client.listAppComponentCompliances(payload);
    case "ListAppComponentRecommendations":
      return client.listAppComponentRecommendations(payload);
    case "ListAppInputSources":
      return client.listAppInputSources(payload);
    case "ListAppVersionAppComponents":
      return client.listAppVersionAppComponents(payload);
    case "ListAppVersionResourceMappings":
      return client.listAppVersionResourceMappings(payload);
    case "ListAppVersionResources":
      return client.listAppVersionResources(payload);
    case "ListAppVersions":
      return client.listAppVersions(payload);
    case "ListApps":
      return client.listApps(payload);
    case "ListRecommendationTemplates":
      return client.listRecommendationTemplates(payload);
    case "ListResiliencyPolicies":
      return client.listResiliencyPolicies(payload);
    case "ListSopRecommendations":
      return client.listSopRecommendations(payload);
    case "ListSuggestedResiliencyPolicies":
      return client.listSuggestedResiliencyPolicies(payload);
    case "ListTestRecommendations":
      return client.listTestRecommendations(payload);
    case "ListUnsupportedAppVersionResources":
      return client.listUnsupportedAppVersionResources(payload);
    case "PublishAppVersion":
      return client.publishAppVersion(payload);
    case "PutDraftAppVersionTemplate":
      return client.putDraftAppVersionTemplate(payload);
    case "RemoveDraftAppVersionResourceMappings":
      return client.removeDraftAppVersionResourceMappings(payload);
    case "ResolveAppVersionResources":
      return client.resolveAppVersionResources(payload);
    case "StartAppAssessment":
      return client.startAppAssessment(payload);
    case "UpdateApp":
      return client.updateApp(payload);
    case "UpdateAppVersion":
      return client.updateAppVersion(payload);
    case "UpdateAppVersionAppComponent":
      return client.updateAppVersionAppComponent(payload);
    case "UpdateAppVersionResource":
      return client.updateAppVersionResource(payload);
    case "UpdateResiliencyPolicy":
      return client.updateResiliencyPolicy(payload);
    default:
      throw new Error(`Unrouted operation: ${operationId}`);
  }
}

function describe(endpoint: { method: string; path: string; operationId: string }): string {
  return `${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the AWS Resilience Hub API.`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ResilienceHubClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const binding = bindingFor(endpoint.operationId, endpoint.method);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: binding.schema,
      handler: (input: unknown) =>
        run(binding.schema, input, (parsed) => binding.execute(client, parsed)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResilienceHubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());
