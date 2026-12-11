import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type WorkspaceScope,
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

/** Semantic MCP server exposing every operation of the Security Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-securityinsights-securityinsights-2019-01-01-preview-swagger";
const SERVER_VERSION = "2019-01-01-preview";

const MAX_INPUT_DEPTH = 24;
const MAX_INPUT_NODES = 5_000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const PLACEHOLDER = /\{(\w+)\}/g;

const short = z.string().max(256);
const text = z.string().max(4_096);
const id = z.string().min(1).max(256);

const scopeShape = {
  subscriptionId: z.string().min(1).max(128).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).max(256).describe("Resource group name"),
  operationalInsightsResourceProvider: z
    .string()
    .min(1)
    .max(256)
    .describe("Workspace resource provider namespace, e.g. Microsoft.OperationalInsights"),
  workspaceName: z.string().min(1).max(256).describe("Log Analytics workspace name"),
};

const odataShape = {
  filter: text.optional().describe("OData $filter expression"),
  orderBy: text.optional().describe("OData $orderby expression"),
  top: z.number().int().positive().max(1_000).optional().describe("OData $top page size"),
  skipToken: text.optional().describe("OData $skipToken continuation token"),
};

const jsonScalar = z.union([z.string().max(4_096), z.number(), z.boolean(), z.null()]);

const userInfo = z
  .object({
    email: short.optional(),
    name: short.optional(),
    objectId: short.nullable().optional(),
  })
  .strict();

const severity = z.enum(["High", "Medium", "Low", "Informational"]);

const alertRule = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z.enum(["Scheduled", "MicrosoftSecurityIncidentCreation", "Fusion"]).optional(),
    properties: z
      .object({
        alertRuleTemplateName: short.optional(),
        description: text.optional(),
        displayName: short.optional(),
        enabled: z.boolean().optional(),
        lastModifiedUtc: short.optional(),
        severity: severity.optional(),
        query: text.optional(),
        queryFrequency: short.optional(),
        queryPeriod: short.optional(),
        suppressionDuration: short.optional(),
        suppressionEnabled: z.boolean().optional(),
        tactics: z.array(short).max(32).optional(),
        triggerOperator: z.enum(["GreaterThan", "LessThan", "Equal", "NotEqual"]).optional(),
        triggerThreshold: z.number().int().optional(),
        productFilter: short.optional(),
        displayNamesFilter: z.array(short).max(100).optional(),
        severitiesFilter: z.array(severity).max(4).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const actionRequest = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z.object({ triggerUri: text.optional() }).strict().optional(),
  })
  .strict();

const bookmark = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z
      .object({
        created: short.optional(),
        displayName: z.string().min(1).max(256),
        labels: z.array(short).max(50).optional(),
        notes: text.optional(),
        query: z.string().min(1).max(4_096),
        queryResult: text.optional(),
        updated: short.optional(),
        createdBy: userInfo.optional(),
        updatedBy: userInfo.optional(),
        incidentInfo: z
          .object({
            incidentId: short,
            relationName: short,
            severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
            title: short,
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const caseResource = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z
      .object({
        caseNumber: z.number().int().optional(),
        closeReason: z.enum(["Resolved", "Dismissed", "TruePositive", "FalsePositive", "Other"]).optional(),
        closedReasonText: text.optional(),
        createdTimeUtc: short.optional(),
        description: text.optional(),
        endTimeUtc: short.optional(),
        labels: z.array(short).max(50).optional(),
        lastComment: text.optional(),
        lastUpdatedTimeUtc: short.optional(),
        owner: userInfo.optional(),
        relatedAlertIds: z.array(short).max(100).optional(),
        severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
        startTimeUtc: z.string().min(1).max(64),
        status: z.enum(["Draft", "New", "InProgress", "Closed"]),
        title: z.string().min(1).max(256),
        totalComments: z.number().int().optional(),
      })
      .strict(),
  })
  .strict();

const caseComment = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    properties: z
      .object({
        createdTimeUtc: short.optional(),
        message: z.string().min(1).max(4_096),
        userInfo: userInfo.optional(),
      })
      .strict(),
  })
  .strict();

const relationNode = z
  .object({
    etag: short.optional(),
    relationNodeId: short.optional(),
    relationNodeKind: z.enum(["Case", "Bookmark"]).optional(),
    relationAdditionalProperties: z
      .record(short)
      .refine((value) => Object.keys(value).length <= 50, { message: "Too many relation properties" })
      .optional(),
  })
  .strict();

const relationsModelInput = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z.enum(["CasesToBookmarks"]).optional(),
    properties: z
      .object({
        relationName: short.optional(),
        sourceRelationNode: relationNode.optional(),
        targetRelationNode: relationNode.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const dataConnector = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z
      .enum([
        "AzureActiveDirectory",
        "AzureSecurityCenter",
        "MicrosoftCloudAppSecurity",
        "ThreatIntelligence",
        "Office365",
        "AmazonWebServicesCloudTrail",
        "AzureAdvancedThreatProtection",
        "MicrosoftDefenderAdvancedThreatProtection",
      ])
      .optional(),
    properties: z
      .object({
        tenantId: short.optional(),
        subscriptionId: short.optional(),
        awsRoleArn: text.optional(),
        dataTypes: z
          .record(jsonScalar)
          .refine((value) => Object.keys(value).length <= 100, { message: "Too many data types" })
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const entityExpandParameters = z
  .object({
    endTime: short.optional(),
    expansionId: short.optional(),
    startTime: short.optional(),
  })
  .strict();

const settings = z
  .object({
    id: short.optional(),
    name: short.optional(),
    type: short.optional(),
    etag: short.optional(),
    kind: z.enum(["UebaSettings", "ToggleSettings"]).optional(),
    properties: z
      .object({
        isEnabled: z.boolean().optional(),
        atpLicenseStatus: z.enum(["Enabled", "Disabled"]).optional(),
        statusInMcas: z.enum(["Enabled", "Disabled"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Operations that accept the OData query parameters. */
const ODATA = new Set(["BookmarkRelations_List", "Cases_List", "Comments_ListByCase", "CaseRelations_List"]);

/** Request body schemas, keyed by operation id. */
const BODIES: Record<string, z.ZodTypeAny> = {
  AlertRules_CreateOrUpdate: alertRule,
  AlertRules_CreateOrUpdateAction: actionRequest,
  Bookmarks_CreateOrUpdate: bookmark,
  BookmarkRelations_CreateOrUpdateRelation: relationsModelInput,
  Cases_CreateOrUpdate: caseResource,
  CaseComments_CreateComment: caseComment,
  CaseRelations_CreateOrUpdateRelation: relationsModelInput,
  DataConnectors_CreateOrUpdate: dataConnector,
  Entities_Expand: entityExpandParameters,
  ProductSettings_Update: settings,
};

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/_+/g, "_").toLowerCase();
}

function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !(name in scopeShape) && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...scopeShape };
  if (endpoint.operationId === "Operations_List") {
    return z.object({}).strict();
  }
  for (const name of pathParams(endpoint.path)) {
    shape[name] = id.describe(`Path parameter ${name}`);
  }
  if (ODATA.has(endpoint.operationId)) {
    Object.assign(shape, odataShape);
  }
  const body = BODIES[endpoint.operationId];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Iteratively bound input size, nesting and prototype-polluting keys. */
function guardInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input payload too large";
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      return "Input nesting too deep";
    }
    const value = item.value;
    if (Array.isArray(value)) {
      for (const child of value) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return `Unsafe object key: ${key}`;
        }
        stack.push({ value: record[key], depth: item.depth + 1 });
      }
    }
  }
  return null;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const rendered = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: rendered }] };
}

function redact(message: string): string {
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/([?&](?:token|access_token|refresh_token|sig|key|code)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{8,})\b/g, "[REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function scopeOf(parsed: Record<string, unknown>): WorkspaceScope {
  return {
    subscriptionId: String(parsed.subscriptionId),
    resourceGroupName: String(parsed.resourceGroupName),
    operationalInsightsResourceProvider: String(parsed.operationalInsightsResourceProvider),
    workspaceName: String(parsed.workspaceName),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const inputSchema = schemaFor(endpoint);
    const names = pathParams(endpoint.path);
    const operationId = endpoint.operationId;
    return {
      name: toolName(operationId),
      description: `${operationId.replace(/_/g, " ")} (${endpoint.method} ${endpoint.path}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema,
      handler: async (input) => {
        const unsafe = guardInput(input);
        if (unsafe !== null) {
          return errorResult(new Error(unsafe));
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const params: Record<string, string> = {};
        for (const name of names) {
          params[name] = String(values[name]);
        }
        try {
          const result = await client.call(operationId, {
            params,
            scope: scopeOf(values),
            query: ODATA.has(operationId)
              ? {
                  filter: values.filter as string | undefined,
                  orderBy: values.orderBy as string | undefined,
                  top: values.top as number | undefined,
                  skipToken: values.skipToken as string | undefined,
                }
              : undefined,
            body: values.body,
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
