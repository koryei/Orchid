import { z } from "zod";
import {
  ApiError,
  DevOpsGuruClient,
  type ClientOptions,
  type JsonValue,
  type PathParams,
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

/** Semantic MCP server exposing every operation of Amazon DevOps Guru. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Where a parameter travels: path template, query string, or JSON body. */
type ParamLocation = "path" | "query" | "body";

/** One declared parameter of an operation. */
interface ParamDef {
  readonly name: string;
  readonly location: ParamLocation;
  readonly schema: z.ZodTypeAny;
}

/** One OpenAPI operation, described declaratively. */
interface OpDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly params: readonly ParamDef[];
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-devops-guru-2020-12-01-openapi";
const SERVER_VERSION = "2020-12-01";

const COLLECTION_TYPE = z.enum(["AWS_CLOUD_FORMATION", "AWS_SERVICE", "AWS_TAGS"]);
const ORG_COLLECTION_TYPE = z.enum([
  "AWS_CLOUD_FORMATION",
  "AWS_SERVICE",
  "AWS_ACCOUNT",
  "AWS_TAGS",
]);
const INSIGHT_TYPE = z.enum(["REACTIVE", "PROACTIVE"]);

const uuidToken = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .optional();
const insightId = z.string().min(1).max(100).regex(/^[\w-]*$/);
const anomalyId = z.string().min(1).max(100).regex(/^[\w~.-]*$/);
const accountId = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12 digit Amazon Web Services account ID");
const timestamp = z.string().min(1).describe("ISO-8601 timestamp");
const maxResults = (max: number) => z.number().int().min(1).max(max);
const pageToken = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .optional();

function pathParam(name: string, schema: z.ZodTypeAny): ParamDef {
  return { name, location: "path", schema };
}

function queryParam(name: string, schema: z.ZodTypeAny): ParamDef {
  return { name, location: "query", schema };
}

function bodyField(name: string, schema: z.ZodTypeAny): ParamDef {
  return { name, location: "body", schema };
}

const COLLECTION_PATH = pathParam("ResourceCollectionType", COLLECTION_TYPE);
const ORG_COLLECTION_PATH = pathParam("OrganizationResourceCollectionType", ORG_COLLECTION_TYPE);
const NEXT_TOKEN_QUERY = queryParam("NextToken", z.string().optional());
const MAX_RESULTS_QUERY = queryParam("MaxResults", z.string().optional());

/** Every `(METHOD, path)` pair of the DevOps Guru OpenAPI document. */
const OPS: readonly OpDef[] = [
  {
    operationId: "AddNotificationChannel",
    method: "PUT",
    path: "/channels",
    description:
      "Add a notification channel (Amazon SNS topic) that DevOps Guru uses to notify you about insight events.",
    params: [bodyField("Config", z.record(z.unknown()).describe("Notification channel configuration"))],
  },
  {
    operationId: "ListNotificationChannels",
    method: "POST",
    path: "/channels",
    description: "List the notification channels configured for DevOps Guru.",
    params: [queryParam("NextToken", z.string().optional()), bodyField("NextToken", uuidToken)],
  },
  {
    operationId: "DeleteInsight",
    method: "DELETE",
    path: "/insights/{Id}",
    description: "Delete an insight along with its anomalies, events and recommendations.",
    params: [pathParam("Id", insightId)],
  },
  {
    operationId: "DescribeInsight",
    method: "GET",
    path: "/insights/{Id}",
    description: "Return details about a single insight identified by its ID.",
    params: [pathParam("Id", insightId), queryParam("AccountId", accountId.optional())],
  },
  {
    operationId: "DescribeAccountHealth",
    method: "GET",
    path: "/accounts/health",
    description:
      "Return open reactive insights, open proactive insights and analyzed metric counts for the account.",
    params: [],
  },
  {
    operationId: "DescribeAccountOverview",
    method: "POST",
    path: "/accounts/overview",
    description: "Return the account overview for a time range, including MTTR for closed insights.",
    params: [
      bodyField("FromTime", timestamp),
      bodyField("ToTime", timestamp.optional()),
    ],
  },
  {
    operationId: "DescribeAnomaly",
    method: "GET",
    path: "/anomalies/{Id}",
    description: "Return details about a single anomaly identified by its ID.",
    params: [pathParam("Id", anomalyId), queryParam("AccountId", accountId.optional())],
  },
  {
    operationId: "DescribeEventSourcesConfig",
    method: "POST",
    path: "/event-sources",
    description: "Return the integration status of services connected to DevOps Guru via EventBridge.",
    params: [],
  },
  {
    operationId: "UpdateEventSourcesConfig",
    method: "PUT",
    path: "/event-sources",
    description: "Enable or disable integration with a service connected through EventBridge.",
    params: [bodyField("EventSources", z.record(z.unknown()).optional())],
  },
  {
    operationId: "DescribeFeedback",
    method: "POST",
    path: "/feedback",
    description: "Return the most recent feedback submitted in the current account and region.",
    params: [bodyField("InsightId", insightId.optional())],
  },
  {
    operationId: "PutFeedback",
    method: "PUT",
    path: "/feedback",
    description: "Collect customer feedback about the specified insight.",
    params: [bodyField("InsightFeedback", z.record(z.unknown()).optional())],
  },
  {
    operationId: "DescribeOrganizationHealth",
    method: "POST",
    path: "/organization/health",
    description: "Return active insights, predictive insights and resource hours for an organization.",
    params: [
      bodyField("AccountIds", z.array(accountId).max(5).optional()),
      bodyField(
        "OrganizationalUnitIds",
        z.array(z.string().min(1).max(68)).max(5).optional()
      ),
    ],
  },
  {
    operationId: "DescribeOrganizationOverview",
    method: "POST",
    path: "/organization/overview",
    description: "Return the organization overview for a time range.",
    params: [
      bodyField("FromTime", timestamp),
      bodyField("ToTime", timestamp.optional()),
      bodyField("AccountIds", z.array(accountId).max(5).optional()),
      bodyField("OrganizationalUnitIds", z.array(z.string().min(1).max(68)).max(5).optional()),
    ],
  },
  {
    operationId: "DescribeOrganizationResourceCollectionHealth",
    method: "POST",
    path: "/organization/health/resource-collection",
    description: "Return the health of an organization resource collection.",
    params: [
      queryParam("NextToken", z.string().optional()),
      bodyField("OrganizationResourceCollectionType", ORG_COLLECTION_TYPE),
      bodyField("AccountIds", z.array(accountId).max(5).optional()),
      bodyField("OrganizationalUnitIds", z.array(z.string().min(1).max(68)).max(5).optional()),
      bodyField("NextToken", uuidToken),
      bodyField("MaxResults", maxResults(500).optional()),
    ],
  },
  {
    operationId: "DescribeResourceCollectionHealth",
    method: "GET",
    path: "/accounts/health/resource-collection/{ResourceCollectionType}",
    description: "Return insight health for a resource collection of the given type.",
    params: [COLLECTION_PATH, queryParam("NextToken", pageToken)],
  },
  {
    operationId: "DescribeServiceIntegration",
    method: "GET",
    path: "/service-integrations",
    description: "Return the integration status of services integrated with DevOps Guru.",
    params: [],
  },
  {
    operationId: "UpdateServiceIntegration",
    method: "PUT",
    path: "/service-integrations",
    description: "Enable or disable integration with a service such as Amazon Web Services Systems Manager.",
    params: [bodyField("ServiceIntegration", z.record(z.unknown()))],
  },
  {
    operationId: "GetCostEstimation",
    method: "GET",
    path: "/cost-estimation",
    description: "Return the monthly cost estimate for analyzing the configured resources.",
    params: [queryParam("NextToken", pageToken)],
  },
  {
    operationId: "StartCostEstimation",
    method: "PUT",
    path: "/cost-estimation",
    description: "Start creating a monthly cost estimate for the configured resources.",
    params: [
      bodyField("ResourceCollection", z.record(z.unknown())),
      bodyField(
        "ClientToken",
        z.string().min(1).max(100).regex(/^[a-zA-Z0-9]+[a-zA-Z0-9-]*$/).optional()
      ),
    ],
  },
  {
    operationId: "GetResourceCollection",
    method: "GET",
    path: "/resource-collections/{ResourceCollectionType}",
    description: "Return the resources of the requested resource collection type.",
    params: [COLLECTION_PATH, queryParam("NextToken", pageToken)],
  },
  {
    operationId: "ListAnomaliesForInsight",
    method: "POST",
    path: "/anomalies/insight/{InsightId}",
    description: "Return the anomalies that belong to a given insight.",
    params: [
      pathParam("InsightId", insightId),
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("StartTimeRange", z.record(z.unknown()).optional()),
      bodyField("MaxResults", maxResults(500).optional()),
      bodyField("NextToken", uuidToken),
      bodyField("AccountId", accountId.optional()),
      bodyField("Filters", z.record(z.unknown()).optional()),
    ],
  },
  {
    operationId: "ListAnomalousLogGroups",
    method: "POST",
    path: "/list-log-anomalies",
    description: "Return the log groups that contain log anomalies.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("InsightId", insightId),
      bodyField("MaxResults", maxResults(200).optional()),
      bodyField("NextToken", uuidToken),
    ],
  },
  {
    operationId: "ListEvents",
    method: "POST",
    path: "/events",
    description: "Return the events emitted by the resources evaluated by DevOps Guru.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("Filters", z.record(z.unknown())),
      bodyField("MaxResults", maxResults(200).optional()),
      bodyField("NextToken", uuidToken),
      bodyField("AccountId", accountId.optional()),
    ],
  },
  {
    operationId: "ListInsights",
    method: "POST",
    path: "/insights",
    description: "Return insights filtered by status.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("StatusFilter", z.record(z.unknown())),
      bodyField("MaxResults", maxResults(100).optional()),
      bodyField("NextToken", uuidToken),
    ],
  },
  {
    operationId: "ListMonitoredResources",
    method: "POST",
    path: "/monitoredResources",
    description: "Return the log groups monitored and tagged by DevOps Guru.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("Filters", z.record(z.unknown()).optional()),
      bodyField("MaxResults", maxResults(50).optional()),
      bodyField("NextToken", uuidToken),
    ],
  },
  {
    operationId: "ListOrganizationInsights",
    method: "POST",
    path: "/organization/insights",
    description: "Return insights associated with an account or organizational unit.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("StatusFilter", z.record(z.unknown())),
      bodyField("MaxResults", maxResults(100).optional()),
      bodyField("AccountIds", z.array(accountId).max(1).optional()),
      bodyField("OrganizationalUnitIds", z.array(z.string().min(1).max(68)).max(1).optional()),
      bodyField("NextToken", uuidToken),
    ],
  },
  {
    operationId: "ListRecommendations",
    method: "POST",
    path: "/recommendations",
    description: "Return the recommendations of an insight with related metrics and events.",
    params: [
      queryParam("NextToken", z.string().optional()),
      bodyField("InsightId", insightId),
      bodyField("NextToken", uuidToken),
      bodyField(
        "Locale",
        z
          .enum(["DE_DE", "EN_US", "EN_GB", "ES_ES", "FR_FR", "IT_IT", "JA_JP", "KO_KR", "PT_BR", "ZH_CN", "ZH_TW"])
          .optional()
      ),
      bodyField("AccountId", accountId.optional()),
    ],
  },
  {
    operationId: "RemoveNotificationChannel",
    method: "DELETE",
    path: "/channels/{Id}",
    description: "Remove a notification channel from DevOps Guru.",
    params: [
      pathParam(
        "Id",
        z.string().regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
      ),
    ],
  },
  {
    operationId: "SearchInsights",
    method: "POST",
    path: "/insights/search",
    description: "Search insights by start time, status, severity and type.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("StartTimeRange", z.record(z.unknown())),
      bodyField("Filters", z.record(z.unknown()).optional()),
      bodyField("MaxResults", maxResults(100).optional()),
      bodyField("NextToken", uuidToken),
      bodyField("Type", INSIGHT_TYPE),
    ],
  },
  {
    operationId: "SearchOrganizationInsights",
    method: "POST",
    path: "/organization/insights/search",
    description: "Search organization insights by account, start time, status, severity and type.",
    params: [
      MAX_RESULTS_QUERY,
      NEXT_TOKEN_QUERY,
      bodyField("AccountIds", z.array(accountId).min(1).max(1)),
      bodyField("StartTimeRange", z.record(z.unknown())),
      bodyField("Filters", z.record(z.unknown()).optional()),
      bodyField("MaxResults", maxResults(100).optional()),
      bodyField("NextToken", uuidToken),
      bodyField("Type", INSIGHT_TYPE),
    ],
  },
  {
    operationId: "UpdateResourceCollection",
    method: "PUT",
    path: "/resource-collections",
    description: "Update the collection of resources that DevOps Guru analyzes.",
    params: [
      bodyField("Action", z.enum(["ADD", "REMOVE"])),
      bodyField("ResourceCollection", z.record(z.unknown())),
    ],
  },
];

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function buildSchema(op: OpDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of op.params) {
    shape[param.name] = param.schema;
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
    return {
      content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toPathParams(op: OpDef, data: Record<string, unknown>): PathParams {
  const out: Record<string, string | number> = {};
  for (const param of op.params) {
    if (param.location !== "path") continue;
    const value = data[param.name];
    if (typeof value === "string" || typeof value === "number") {
      out[param.name] = value;
    }
  }
  return out;
}

function toQuery(op: OpDef, data: Record<string, unknown>): Query {
  const out: Record<string, QueryValue> = {};
  for (const param of op.params) {
    if (param.location !== "query") continue;
    const value = data[param.name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[param.name] = value;
    }
  }
  return out;
}

function toBody(op: OpDef, data: Record<string, unknown>): JsonValue | undefined {
  const fields: Record<string, JsonValue> = {};
  let hasField = false;
  for (const param of op.params) {
    if (param.location !== "body") continue;
    const value = data[param.name];
    if (value !== undefined) {
      fields[param.name] = value as JsonValue;
      hasField = true;
    }
  }
  return hasField ? fields : undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DevOpsGuruClient): readonly McpTool[] {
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
        const body = toBody(op, data);
        try {
          const result = await client.invoke(op.method, op.path, toPathParams(op, data), {
            query: toQuery(op, data),
            ...(body === undefined ? {} : { body }),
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
export function createMcpServer(client: DevOpsGuruClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DevOpsGuruClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DevOpsGuruClient());

export type { ClientOptions };
