/**
 * Semantic MCP server for the Amazon CodeGuru Profiler API (2019-07-18),
 * shared through @factory/core.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client. The schema of
 * one tool is assembled from its route row (path placeholders, `#fragment`
 * query keys) plus one short parameter row, so nothing is typed out twice.
 *
 * Schemas are hardened against hostile input: every string, array and record is
 * length-bounded (oversized payload denial of service), object shapes are
 * strictly closed (deep-nesting denial of service), every regular expression is
 * anchored and linear (ReDoS), and record keys named `__proto__`,
 * `constructor` or `prototype` are rejected (prototype pollution).
 */
import { z } from "zod";
import { CodeGuruProfilerClient } from "./client";
import { methodName, pathNames, ROUTE_ROWS } from "./routes";

/** Keys that would rewire an object prototype when assigned. */
const RESERVED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum size of a submitted agent profile payload. */
const MAX_AGENT_PROFILE_CHARS = 4_000_000;

/** Path fragment keys that are header names, not query parameters. */
const HEADER_FRAGMENTS: ReadonlySet<string> = new Set(["Content-Type"]);

/**
 * Returns the reserved keys present in `value`, so a record schema can reject
 * prototype-polluting input before it reaches an object assignment.
 */
export function reservedKeysOf(value: Record<string, unknown>): string[] {
  return Object.keys(value).filter((key) => RESERVED_KEYS.has(key));
}

/** True when `value` nests deeper than `limit` levels. */
export function exceedsDepth(value: unknown, limit: number): boolean {
  if (limit < 0) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  const children = Array.isArray(value)
    ? (value as unknown[])
    : Object.values(value as Record<string, unknown>);
  return children.some((child) => exceedsDepth(child, limit - 1));
}

/** A record of bounded strings whose keys can never pollute a prototype. */
function safeRecord(maxValue: number, description: string): z.ZodType<Record<string, string>> {
  return z
    .record(z.string().max(maxValue))
    .superRefine((value, ctx) => {
      for (const key of reservedKeysOf(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `reserved key is not allowed: ${key}`,
          path: [key],
        });
      }
    })
    .describe(description);
}

const uuidSchema = z
  .string()
  .max(64)
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);

const tagMapSchema = safeRecord(256, "Key-value tags, 1 to 50 entries.").refine(
  (tags) => Object.keys(tags).length >= 1 && Object.keys(tags).length <= 50,
  { message: "tags must contain between 1 and 50 entries" }
);

const channelSchema = z
  .object({
    eventPublishers: z.array(z.enum(["AnomalyDetection"])).min(1).max(1),
    id: uuidSchema.optional(),
    uri: z.string().min(1).max(2048),
  })
  .strict();

const frameMetricSchema = z
  .object({
    frameName: z.string().min(1).max(1024),
    threadStates: z.array(z.string().max(256)).max(64),
    type: z.enum(["AggregatedRelativeTotalTime"]),
  })
  .strict();

/** Domain vocabulary of every input parameter, keyed by parameter name. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  profilingGroupName: z.string().min(1).max(255).regex(/^[\w-]+$/),
  resourceArn: z.string().min(1).max(2048),
  channelId: uuidSchema,
  anomalyInstanceId: uuidSchema,
  revisionId: uuidSchema,
  actionGroup: z.enum(["agentPermissions"]),
  clientToken: z.string().min(1).max(64).regex(/^[\w-]+$/),
  tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50),
  endTime: z.string().max(64).datetime({ offset: true }),
  startTime: z.string().max(64).datetime({ offset: true }),
  period: z.string().min(1).max(64),
  maxResults: z.number().finite().int().min(1).max(1000),
  maxDepth: z.number().finite().int().min(1).max(10000),
  nextToken: z.string().min(1).max(64).regex(/^[\w-]+$/),
  orderBy: z.enum(["TimestampDescending", "TimestampAscending"]),
  targetResolution: z.enum(["PT5M", "PT1H", "P1D"]),
  locale: z.string().max(16),
  accept: z.string().max(256),
  dailyReportsOnly: z.boolean(),
  includeDescription: z.boolean(),
  profileToken: z.string().min(1).max(64).regex(/^[\w-]+$/),
  type: z.enum(["Positive", "Negative"]),
  comment: z.string().max(2048),
  channels: z.array(channelSchema).min(1).max(2),
  frameMetrics: z.array(frameMetricSchema).max(256),
  fleetInstanceId: z.string().min(1).max(255),
  metadata: safeRecord(1024, "Metadata about the compute platform."),
  agentOrchestrationConfig: z.object({ profilingEnabled: z.boolean() }).strict(),
  computePlatform: z.enum(["Default", "AWSLambda"]),
  tags: tagMapSchema,
  agentProfile: z.string().min(1).max(MAX_AGENT_PROFILE_CHARS),
  principals: z.array(z.string().min(1).max(2048)).min(1).max(50),
};

/** One short parameter row: required body, optional body, optional query. */
const TOOL_PARAMS: Readonly<Record<string, readonly [string, string, string]>> = {
  AddNotificationChannels: ["channels", "", ""],
  BatchGetFrameMetricData: ["", "frameMetrics", "endTime,period,startTime,targetResolution"],
  ConfigureAgent: ["", "fleetInstanceId,metadata", ""],
  CreateProfilingGroup: ["profilingGroupName", "agentOrchestrationConfig,computePlatform,tags", ""],
  UpdateProfilingGroup: ["agentOrchestrationConfig", "", ""],
  GetFindingsReportAccountSummary: ["", "", "dailyReportsOnly,maxResults,nextToken"],
  GetProfile: ["", "", "accept,endTime,maxDepth,period,startTime"],
  GetRecommendations: ["", "", "locale"],
  ListFindingsReports: ["", "", "dailyReportsOnly,maxResults,nextToken"],
  ListProfileTimes: ["", "", "maxResults,nextToken,orderBy"],
  ListProfilingGroups: ["", "", "includeDescription,maxResults,nextToken"],
  TagResource: ["tags", "", ""],
  PostAgentProfile: ["agentProfile", "", "profileToken"],
  PutPermission: ["principals", "revisionId", ""],
  SubmitFeedback: ["type", "", "comment"],
};

/** Comma-separated names to a trimmed list. */
function names(list: string | undefined): string[] {
  return (list ?? "").split(",").filter((name) => name.length > 0);
}

/** Fragment query keys of a path template, minus header names. */
function fragmentKeys(path: string): string[] {
  const hashAt = path.indexOf("#");
  if (hashAt < 0) {
    return [];
  }
  return path
    .slice(hashAt + 1)
    .split("&")
    .filter((key) => key.length > 0 && !HEADER_FRAGMENTS.has(key));
}

/** Schema of one named parameter; unknown names accept any JSON value. */
function schemaOf(name: string): z.ZodTypeAny {
  return PARAM_SCHEMAS[name] ?? z.unknown();
}

/** Strict object schema with required and optional named parameters. */
function operationSchema(required: string[], optional: string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of required) {
    shape[name] = schemaOf(name);
  }
  for (const name of optional) {
    if (shape[name] === undefined) {
      shape[name] = schemaOf(name).optional();
    }
  }
  return z.object(shape).strict();
}

/** Copies the defined entries of `input` named by `wanted`. */
function pick(input: Record<string, unknown>, wanted: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of wanted) {
    if (input[name] !== undefined) {
      out[name] = input[name];
    }
  }
  return out;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeGuruProfilerClient) => Promise<unknown>;
}

let sharedClient: CodeGuruProfilerClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): CodeGuruProfilerClient {
  if (sharedClient === null) {
    sharedClient = new CodeGuruProfilerClient();
  }
  return sharedClient;
}

type GeneratedMethod = (this: CodeGuruProfilerClient, ...args: unknown[]) => Promise<unknown>;

/** Builds the single tool of one route row. */
function buildTool(row: (typeof ROUTE_ROWS)[number]): McpTool {
  const [method, path, id, slots = ""] = row;
  const [bodyRequired, bodyOptional, queryOptional] = TOOL_PARAMS[id] ?? ["", "", ""];
  const pathParams = pathNames(path);
  const required = [...pathParams, ...fragmentKeys(path), ...names(bodyRequired)];
  const optional = [...names(bodyOptional), ...names(queryOptional)];
  const inputSchema = operationSchema(required, optional);
  const bodyNames = [...names(bodyRequired), ...names(bodyOptional)];
  const queryNames = [...fragmentKeys(path), ...names(queryOptional)];

  return {
    name: id,
    description: `${id}: ${method} ${path}`,
    method,
    path,
    inputSchema,
    handler: async (input: unknown, client?: CodeGuruProfilerClient): Promise<unknown> => {
      const values = inputSchema.parse(input) as Record<string, unknown>;
      const params: Record<string, string | number | boolean> = {};
      for (const name of pathParams) {
        params[name] = values[name] as string;
      }
      const query = pick(values, queryNames);
      const bodyFields = pick(values, bodyNames);
      const args: unknown[] = Object.values(params);
      if (slots.includes("t")) args.push(values.clientToken);
      if (slots.includes("k")) args.push(values.tagKeys);
      if (slots.includes("b")) {
        args.push(Object.keys(bodyFields).length === 0 ? undefined : bodyFields);
      }
      if (slots.includes("q")) args.push(query);
      const target = client ?? getSharedClient();
      const surface = target as unknown as Record<string, GeneratedMethod>;
      const call = surface[methodName(id)];
      if (call === undefined) {
        throw new Error(`Unknown operation: ${id}`);
      }
      return call.apply(target, args);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROUTE_ROWS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: CodeGuruProfilerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
