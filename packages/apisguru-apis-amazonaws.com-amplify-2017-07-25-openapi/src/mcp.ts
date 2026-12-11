/**
 * Semantic MCP server for the AWS Amplify API (2017-07-25).
 *
 * Every OpenAPI operation is one row of a compact tool table. Each row is
 * expanded into an MCP tool with a strict Zod input schema (path, query and
 * body fields) and a generic handler that dispatches through the SDK client.
 *
 * Untrusted tool input is bounded before it reaches a schema: nesting depth,
 * node count, string length and prototype-polluting keys are all refused, and
 * rejection messages carry only a field path and an issue code so a submitted
 * value (and any credential inside it) is never echoed back.
 */
import { z } from "zod";
import { assertBoundedInput } from "./security";
import { AmplifyClient, type JsonObject, type QueryParams } from "./client";

const appIdSchema = z
  .string()
  .regex(/^d[a-z0-9]+$/)
  .min(1)
  .max(20)
  .describe("Unique ID for an Amplify app, e.g. d1abcdefghijkl.");

const branchNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of a branch that is part of an Amplify app.");

const jobIdSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .max(255)
  .describe("Unique numeric ID for a job.");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of a backend environment of an Amplify app.");

const domainNameSchema = z
  .string()
  .max(64)
  .refine(isDomainName, { message: "Not a valid fully qualified domain name" })
  .describe("Fully qualified domain name, e.g. example.com.");

const webhookIdSchema = z
  .string()
  .max(255)
  .describe("Unique ID for a webhook.");

const artifactIdSchema = z
  .string()
  .max(255)
  .describe("Unique ID for an artifact.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:amplify:.*/)
  .max(2048)
  .describe("Amazon Resource Name of an Amplify resource.");

const nextTokenSchema = z
  .string()
  .max(2000)
  .describe("Pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of records to list in a single response.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove; values are ignored.");

const platformSchema = z
  .enum(["WEB", "WEB_DYNAMIC", "WEB_COMPUTE"])
  .describe("Hosting platform: WEB (static), WEB_COMPUTE (SSR) or WEB_DYNAMIC (legacy SSR).");

const stageSchema = z
  .enum(["PRODUCTION", "BETA", "DEVELOPMENT", "EXPERIMENTAL", "PULL_REQUEST"])
  .describe("Deployment stage of the branch.");

const jobTypeSchema = z
  .enum(["RELEASE", "RETRY", "MANUAL", "WEB_HOOK"])
  .describe("Type of job to start: RELEASE, RETRY, MANUAL or WEB_HOOK.");

const environmentVariablesSchema = z
  .record(z.string().max(5500))
  .refine(isBoundedRecord, { message: "At most 50 environment variables" })
  .describe("Map of environment variable name to value.");

const tagMapSchema = z
  .record(z.string().max(256))
  .refine(isBoundedRecord, { message: "At most 50 tags" })
  .describe("Map of tag key to tag value, at most 50 entries.");

const customRulesSchema = z
  .array(
    z.object({
      source: z.string().min(1).max(2048).describe("Source pattern of the rule."),
      target: z.string().min(1).max(2048).describe("Target pattern of the rule."),
      status: z.string().min(3).max(7).optional().describe("HTTP status code, e.g. 200 or 302."),
      condition: z.string().max(2048).optional().describe("Condition such as a country code."),
    })
  )
  .max(100)
  .describe("Custom rewrite and redirect rules for the app.");

const autoBranchCreationConfigSchema = z
  .object({
    stage: stageSchema.optional(),
    framework: z.string().max(255).optional(),
    enableAutoBuild: z.boolean().optional(),
    environmentVariables: environmentVariablesSchema.optional(),
    basicAuthCredentials: z.string().max(2000).optional(),
    enableBasicAuth: z.boolean().optional(),
    enablePerformanceMode: z.boolean().optional(),
    buildSpec: z.string().min(1).max(25000).optional(),
    enablePullRequestPreview: z.boolean().optional(),
    pullRequestEnvironmentName: z.string().max(20).optional(),
  })
  .describe("Configuration applied to automatically created branches.");

const subDomainSettingsSchema = z
  .array(
    z.object({
      prefix: z.string().max(255).describe("Subdomain prefix."),
      branchName: branchNameSchema,
    })
  )
  .max(500)
  .describe("Subdomain prefix to branch mappings for a domain association.");

const autoSubDomainPatternsSchema = z
  .array(z.string().min(1).max(2048))
  .max(100)
  .describe("Branch patterns for automatic subdomain creation.");

const autoSubDomainRoleSchema = z
  .string()
  .max(1000)
  .describe("IAM service role ARN used to create subdomains automatically.");

/** Schemas of the path parameters used by the route table. */
const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  appId: appIdSchema,
  branchName: branchNameSchema,
  jobId: jobIdSchema,
  environmentName: environmentNameSchema,
  domainName: domainNameSchema,
  webhookId: webhookIdSchema,
  artifactId: artifactIdSchema,
  resourceArn: resourceArnSchema,
};

/** Schemas of the query parameters used by the route table. */
const QUERY_FIELDS: Record<string, z.ZodTypeAny> = {
  nextToken: nextTokenSchema,
  maxResults: maxResultsSchema,
  environmentName: environmentNameSchema,
  tagKeys: tagKeysSchema,
};

/** Schemas of the request body fields, shared by every operation. */
const BODY_FIELDS: Record<string, z.ZodTypeAny> = {
  name: z.string().min(1).max(255).describe("Name for the Amplify app."),
  description: z.string().max(1000).optional(),
  repository: z.string().max(1000).optional(),
  platform: platformSchema.optional(),
  iamServiceRoleArn: z.string().max(1000).optional(),
  oauthToken: z.string().min(1).max(255).optional(),
  accessToken: z.string().min(1).max(255).optional(),
  environmentVariables: environmentVariablesSchema.optional(),
  enableBranchAutoBuild: z.boolean().optional(),
  enableBranchAutoDeletion: z.boolean().optional(),
  enableBasicAuth: z.boolean().optional(),
  basicAuthCredentials: z.string().max(2000).optional(),
  customRules: customRulesSchema.optional(),
  tags: tagMapSchema.optional(),
  buildSpec: z.string().min(1).max(25000).optional(),
  customHeaders: z.string().max(25000).optional(),
  enableAutoBranchCreation: z.boolean().optional(),
  autoBranchCreationPatterns: z.array(z.string().min(1).max(2048)).max(100).optional(),
  autoBranchCreationConfig: autoBranchCreationConfigSchema.optional(),
  environmentName: z.string().min(1).max(255).optional(),
  stackName: z.string().min(1).max(255).optional(),
  deploymentArtifacts: z.string().min(1).max(1000).optional(),
  branchName: branchNameSchema.optional(),
  stage: stageSchema.optional(),
  framework: z.string().max(255).optional(),
  enableNotification: z.boolean().optional(),
  enableAutoBuild: z.boolean().optional(),
  enablePerformanceMode: z.boolean().optional(),
  ttl: z.string().max(32).optional(),
  displayName: z.string().max(255).optional(),
  enablePullRequestPreview: z.boolean().optional(),
  pullRequestEnvironmentName: z.string().max(20).optional(),
  backendEnvironmentArn: z.string().max(1000).optional(),
  fileMap: z.record(z.string().max(32)).optional().describe("Map of file name to MD5 hash."),
  domainName: domainNameSchema.optional(),
  subDomainSettings: subDomainSettingsSchema.optional(),
  enableAutoSubDomain: z.boolean().optional(),
  autoSubDomainCreationPatterns: autoSubDomainPatternsSchema.optional(),
  autoSubDomainIAMRole: autoSubDomainRoleSchema.optional(),
  startTime: z.string().datetime().optional().describe("Inclusive start of the log range."),
  endTime: z.string().datetime().optional().describe("Inclusive end of the log range."),
  jobType: jobTypeSchema.optional(),
  jobId: jobIdSchema.optional(),
  jobReason: z.string().max(255).optional(),
  commitId: z.string().max(255).optional(),
  commitMessage: z.string().max(10000).optional(),
  commitTime: z.string().datetime().optional(),
  sourceUrl: z.string().max(3000).optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AmplifyClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AmplifyClient) => Promise<unknown>;
}

/**
 * One row of the tool table: `operationId|METHOD path|query keys|body fields`.
 *
 * A body field suffixed with `!` is required; query keys are comma separated.
 */
const TOOL_ROWS: ReadonlyArray<string> = [
  "CreateApp|POST /apps||name! description repository platform iamServiceRoleArn oauthToken accessToken environmentVariables enableBranchAutoBuild enableBranchAutoDeletion enableBasicAuth basicAuthCredentials customRules tags buildSpec customHeaders enableAutoBranchCreation autoBranchCreationPatterns autoBranchCreationConfig",
  "ListApps|GET /apps|nextToken,maxResults|",
  "CreateBackendEnvironment|POST /apps/{appId}/backendenvironments||environmentName! stackName deploymentArtifacts",
  "ListBackendEnvironments|GET /apps/{appId}/backendenvironments|nextToken,maxResults,environmentName|",
  "CreateBranch|POST /apps/{appId}/branches||branchName! description stage framework enableNotification enableAutoBuild environmentVariables basicAuthCredentials enableBasicAuth enablePerformanceMode tags buildSpec ttl displayName enablePullRequestPreview pullRequestEnvironmentName backendEnvironmentArn",
  "ListBranches|GET /apps/{appId}/branches|nextToken,maxResults|",
  "CreateDeployment|POST /apps/{appId}/branches/{branchName}/deployments||fileMap",
  "CreateDomainAssociation|POST /apps/{appId}/domains||domainName! subDomainSettings! enableAutoSubDomain autoSubDomainCreationPatterns autoSubDomainIAMRole",
  "ListDomainAssociations|GET /apps/{appId}/domains|nextToken,maxResults|",
  "CreateWebhook|POST /apps/{appId}/webhooks||branchName! description",
  "ListWebhooks|GET /apps/{appId}/webhooks|nextToken,maxResults|",
  "DeleteApp|DELETE /apps/{appId}||",
  "GetApp|GET /apps/{appId}||",
  "UpdateApp|POST /apps/{appId}||name description platform iamServiceRoleArn environmentVariables enableBranchAutoBuild enableBranchAutoDeletion enableBasicAuth basicAuthCredentials customRules buildSpec customHeaders enableAutoBranchCreation autoBranchCreationPatterns autoBranchCreationConfig repository oauthToken accessToken",
  "DeleteBackendEnvironment|DELETE /apps/{appId}/backendenvironments/{environmentName}||",
  "GetBackendEnvironment|GET /apps/{appId}/backendenvironments/{environmentName}||",
  "DeleteBranch|DELETE /apps/{appId}/branches/{branchName}||",
  "GetBranch|GET /apps/{appId}/branches/{branchName}||",
  "UpdateBranch|POST /apps/{appId}/branches/{branchName}||description framework stage enableNotification enableAutoBuild environmentVariables basicAuthCredentials enableBasicAuth enablePerformanceMode buildSpec ttl displayName enablePullRequestPreview pullRequestEnvironmentName backendEnvironmentArn",
  "DeleteDomainAssociation|DELETE /apps/{appId}/domains/{domainName}||",
  "GetDomainAssociation|GET /apps/{appId}/domains/{domainName}||",
  "UpdateDomainAssociation|POST /apps/{appId}/domains/{domainName}||enableAutoSubDomain subDomainSettings autoSubDomainCreationPatterns autoSubDomainIAMRole",
  "DeleteJob|DELETE /apps/{appId}/branches/{branchName}/jobs/{jobId}||",
  "GetJob|GET /apps/{appId}/branches/{branchName}/jobs/{jobId}||",
  "DeleteWebhook|DELETE /webhooks/{webhookId}||",
  "GetWebhook|GET /webhooks/{webhookId}||",
  "UpdateWebhook|POST /webhooks/{webhookId}||branchName description",
  "GenerateAccessLogs|POST /apps/{appId}/accesslogs||domainName! startTime endTime",
  "GetArtifactUrl|GET /artifacts/{artifactId}||",
  "ListArtifacts|GET /apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts|nextToken,maxResults|",
  "ListJobs|GET /apps/{appId}/branches/{branchName}/jobs|nextToken,maxResults|",
  "StartJob|POST /apps/{appId}/branches/{branchName}/jobs||jobType! jobId jobReason commitId commitMessage commitTime",
  "ListTagsForResource|GET /tags/{resourceArn}||",
  "TagResource|POST /tags/{resourceArn}||tags!",
  "StartDeployment|POST /apps/{appId}/branches/{branchName}/deployments/start||jobId sourceUrl",
  "StopJob|DELETE /apps/{appId}/branches/{branchName}/jobs/{jobId}/stop||",
  "UntagResource|DELETE /tags/{resourceArn}#tagKeys|tagKeys|",
];

let sharedClient: AmplifyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AmplifyClient {
  if (sharedClient === null) {
    sharedClient = new AmplifyClient();
  }
  return sharedClient;
}

/**
 * Wraps `schema` with the shared hostile-input limits so oversized, deeply
 * nested or prototype-polluting payloads are refused before any field
 * validation runs.
 */
function boundedSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  return z.unknown().superRefine((value, ctx) => {
    try {
      assertBoundedInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid tool input",
      });
      return;
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${issue.path.join(".") || "(root)"}: ${issue.code}`,
        });
      }
    }
  });
}

function pathKeysOf(path: string): string[] {
  return Array.from(path.matchAll(/\{([A-Za-z0-9_]+)\}/g), (match) => match[1] ?? "");
}

interface ToolRow {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly pathKeys: readonly string[];
  readonly queryKeys: readonly string[];
  readonly bodyKeys: ReadonlyArray<{ key: string; required: boolean }>;
}

function parseRow(row: string): ToolRow {
  const [name = "", route = "", query = "", body = ""] = row.split("|");
  const space = route.indexOf(" ");
  const method = route.slice(0, space);
  const path = route.slice(space + 1);
  return {
    name,
    method,
    path,
    pathKeys: pathKeysOf(path),
    queryKeys: query.length === 0 ? [] : query.split(","),
    bodyKeys: body
      .split(" ")
      .filter((field) => field.length > 0)
      .map((field) =>
        field.endsWith("!")
          ? { key: field.slice(0, -1), required: true }
          : { key: field, required: false }
      ),
  };
}

function schemaFor(row: ToolRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of row.pathKeys) {
    shape[key] = PATH_FIELDS[key] ?? z.string().min(1);
  }
  for (const key of row.queryKeys) {
    shape[key] = (QUERY_FIELDS[key] ?? z.string()).optional();
  }
  for (const { key, required } of row.bodyKeys) {
    const field = BODY_FIELDS[key] ?? z.string();
    shape[key] = required ? field : field.optional();
  }
  return z.object(shape);
}

async function runRow(
  row: ToolRow,
  input: unknown,
  client: AmplifyClient | undefined
): Promise<unknown> {
  const tool = findTool(row.name);
  const parsed = (tool === undefined ? input : tool.inputSchema.parse(input)) as Record<
    string,
    unknown
  >;
  const active = client ?? getSharedClient();
  const params: Record<string, string> = {};
  for (const key of row.pathKeys) {
    params[key] = String(parsed[key]);
  }
  const query: QueryParams = {};
  for (const key of row.queryKeys) {
    const value = parsed[key];
    if (value !== undefined) {
      query[key] = value as QueryParams[string];
    }
  }
  const body: JsonObject = {};
  if (row.method === "POST") {
    for (const [key, value] of Object.entries(parsed)) {
      if (value === undefined || row.pathKeys.includes(key) || row.queryKeys.includes(key)) {
        continue;
      }
      body[key] = value;
    }
  }
  return active.call(
    row.method,
    row.path,
    params,
    undefined,
    row.method === "POST" ? body : undefined,
    query
  );
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_ROWS.map((raw) => {
  const row = parseRow(raw);
  const tool: McpTool = {
    name: row.name,
    description: `${row.name}: ${row.method} ${row.path} on the AWS Amplify API.`,
    method: row.method,
    path: row.path,
    inputSchema: boundedSchema(schemaFor(row)),
    handler: (input: unknown, client?: AmplifyClient): Promise<unknown> =>
      runRow(row, input, client),
  };
  return tool;
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AmplifyClient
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

/** Maximum number of environment variables or tags accepted in one call. */
export const MAX_RECORD_ENTRIES = 50;

/**
 * True when `value` is a DNS name whose labels are 1-63 characters, contain no
 * leading or trailing hyphen, and whose total length is at most 253. Splitting
 * first keeps the check linear: no regex backtracking on hostile input.
 */
export function isDomainName(value: string): boolean {
  const trimmed = value.endsWith(".") ? value.slice(0, -1) : value;
  if (trimmed.length === 0 || trimmed.length > 253) {
    return false;
  }
  const labels = trimmed.split(".");
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return false;
    }
    if (label.startsWith("-") || label.endsWith("-")) {
      return false;
    }
    for (const char of label) {
      const isAlnum =
        (char >= "a" && char <= "z") || (char >= "A" && char <= "Z") || (char >= "0" && char <= "9");
      if (!isAlnum && char !== "-") {
        return false;
      }
    }
  }
  return true;
}

/** True when a record stays within {@link MAX_RECORD_ENTRIES} entries. */
export function isBoundedRecord(value: Record<string, string>): boolean {
  return Object.keys(value).length <= MAX_RECORD_ENTRIES;
}
