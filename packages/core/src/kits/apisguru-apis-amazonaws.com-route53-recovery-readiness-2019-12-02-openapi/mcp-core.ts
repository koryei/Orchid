/**
 * Semantic MCP tool table for AWS Route 53 Recovery Readiness.
 *
 * One tool per OpenAPI operation. Each strict Zod schema is generated from the
 * operation's path template plus a small table of body and query fields, and
 * every handler dispatches to the matching SDK method, so no tool is typed out
 * by hand.
 */
import { z } from "zod";
import type { RecoveryReadinessClient } from "./methods";
import type { EndpointSpec } from "./client-core";
import { SDK_ENDPOINTS } from "./routes";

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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi";
const SERVER_VERSION = "2019-12-02";

const CRLF_PATTERN = /[\r\n\0]/;
const FORBIDDEN_KEY_PATTERN = /^(?:__proto__|constructor|prototype)$/;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MAX_NAME = 64;
const MAX_ARN = 2048;
const MAX_TOKEN = 2048;
const MAX_TAG_COUNT = 50;
const MAX_TAG_KEY = 128;
const MAX_TAG_VALUE = 256;
const MAX_LIST_ITEMS = 600;
const MAX_HEADERS = 32;
const MAX_HEADER_VALUE = 1024;
const MAX_RESOURCES = 200;
const MAX_MESSAGE_PREVIEW = 300;
const MAX_INPUT_DEPTH = 16;
const REDACTED = "[REDACTED]";
const SENSITIVE_KEY_PATTERN =
  /(token|secret|password|passwd|credential|authorization|signature|api[-_]?key|cookie)/i;

function hasForbiddenKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== "object") {
    return false;
  }
  const entries: readonly (readonly [string, unknown])[] = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value);
  for (const [key, item] of entries) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) {
      return true;
    }
    if (hasForbiddenKeys(item, depth + 1)) {
      return true;
    }
  }
  return false;
}

function depthOf(value: unknown, depth = 0): number {
  if (depth > 64 || value === null || typeof value !== "object") {
    return depth;
  }
  const entries: readonly unknown[] = Array.isArray(value) ? value : Object.values(value);
  let deepest = depth;
  for (const item of entries) {
    deepest = Math.max(deepest, depthOf(item, depth + 1));
  }
  return deepest;
}

function cleanLabel(label: string): string {
  return label.replace(CRLF_PATTERN, "");
}

const nameSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .regex(/^[A-Za-z0-9_-]+$/, { message: "must match [a-zA-Z0-9_-]+" })
  .describe("Name of the resource, at most 64 characters of [a-zA-Z0-9_-]");

const arnSchema = z
  .string()
  .min(1)
  .max(MAX_ARN)
  .refine((value) => !CRLF_PATTERN.test(value), { message: "must not contain CR, LF or NUL" })
  .describe("Amazon Resource Name (ARN) identifying the resource");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The number of objects to return in this call (1-1000)");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(MAX_TOKEN)
  .refine((value) => !CRLF_PATTERN.test(value), { message: "must not contain CR, LF or NUL" })
  .describe("Pagination token from a previous NextToken response");

const tagsSchema = z
  .record(z.string().max(MAX_TAG_VALUE))
  .refine((value) => Object.keys(value).length <= MAX_TAG_COUNT, {
    message: `at most ${MAX_TAG_COUNT} tags`,
  })
  .refine((value) => Object.keys(value).every((key) => key.length <= MAX_TAG_KEY), {
    message: `tag keys must be at most ${MAX_TAG_KEY} characters`,
  })
  .refine((value) => !hasForbiddenKeys(value), { message: "forbidden tag key" })
  .describe("A collection of tags associated with a resource");

const resourceSetTypeSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/^AWS::[A-Za-z0-9]+::[A-Za-z0-9]+$/, { message: "must match AWS::<service>::<type>" })
  .describe("Resource type of the resources in the set, e.g. AWS::EC2::Volume");

const stringListSchema = z
  .array(z.string().max(MAX_ARN))
  .max(MAX_LIST_ITEMS)
  .describe("A list of string values");

const resourceSchema = z
  .object({
    ComponentId: z.string().max(MAX_ARN).optional(),
    DnsTargetResource: z
      .object({
        DomainName: z.string().max(MAX_ARN).optional(),
        HostedZoneArn: z.string().max(MAX_ARN).optional(),
        RecordSetId: z.string().max(MAX_ARN).optional(),
        RecordType: z.string().max(64).optional(),
        TargetResource: z
          .object({
            NLBResource: z.object({ Arn: z.string().max(MAX_ARN).optional() }).strict().optional(),
            R53Resource: z
              .object({
                DomainName: z.string().max(MAX_ARN).optional(),
                RecordSetId: z.string().max(MAX_ARN).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    ReadinessScopes: z.array(z.string().max(MAX_ARN)).max(MAX_LIST_ITEMS).optional(),
    ResourceArn: z.string().max(MAX_ARN).optional(),
  })
  .strict()
  .refine((value) => !hasForbiddenKeys(value), { message: "forbidden key" })
  .describe("A resource element of a resource set");

const resourcesSchema = z
  .array(resourceSchema)
  .max(MAX_RESOURCES)
  .describe("A list of resource objects");

const pagingShape = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
  MaxResults: z.string().max(32).optional().describe("Pagination limit (header-style alias)"),
  NextToken: nextTokenSchema.optional().describe("Pagination token (header-style alias)"),
};

const headerSchema = z
  .record(z.string().max(MAX_HEADER_VALUE))
  .refine((value) => Object.keys(value).length <= MAX_HEADERS, {
    message: `at most ${MAX_HEADERS} headers`,
  })
  .refine((value) => Object.keys(value).every((key) => HEADER_NAME_PATTERN.test(key)), {
    message: "invalid header name",
  })
  .refine((value) => Object.values(value).every((item) => !CRLF_PATTERN.test(item)), {
    message: "must not contain CR, LF or NUL",
  })
  .refine((value) => !hasForbiddenKeys(value), { message: "forbidden header name" });

const callHeaders = {
  headers: headerSchema.optional().describe("Extra request headers, typically X-Amz-* SigV4 values"),
};

/** Schema of every `{placeholder}` and `#fragment` field of a path template. */
const PARAM_SCHEMAS: Record<string, z.ZodTypeAny> = {
  cellName: nameSchema,
  crossAccountAuthorization: arnSchema,
  readinessCheckName: nameSchema,
  recoveryGroupName: nameSchema,
  resourceSetName: nameSchema,
  resourceIdentifier: arnSchema,
  resourceArn: arnSchema,
  tagKeys: stringListSchema,
};

/** Template parameter name to schema field name where they differ. */
const PARAM_FIELDS: Record<string, string> = {
  "resource-arn": "resourceArn",
};

/** Operations that accept the shared pagination fields. */
const PAGED: ReadonlySet<string> = new Set([
  "ListCells",
  "ListCrossAccountAuthorizations",
  "ListReadinessChecks",
  "ListRecoveryGroups",
  "ListResourceSets",
  "ListRules",
  "GetCellReadinessSummary",
  "GetReadinessCheckResourceStatus",
  "GetReadinessCheckStatus",
  "GetRecoveryGroupReadinessSummary",
  "DeleteReadinessCheck",
  "GetReadinessCheck",
  "DeleteRecoveryGroup",
  "GetRecoveryGroup",
]);

/** Structured body and query fields of one operation, keyed by operation id. */
const EXTRAS: Record<string, Record<string, z.ZodTypeAny>> = {
  CreateCell: {
    cellName: nameSchema,
    cells: stringListSchema.optional(),
    tags: tagsSchema.optional(),
  },
  CreateCrossAccountAuthorization: { crossAccountAuthorization: arnSchema },
  CreateReadinessCheck: {
    readinessCheckName: nameSchema,
    resourceSetName: nameSchema,
    tags: tagsSchema.optional(),
  },
  CreateRecoveryGroup: {
    recoveryGroupName: nameSchema,
    cells: stringListSchema.optional(),
    tags: tagsSchema.optional(),
  },
  CreateResourceSet: {
    resourceSetName: nameSchema,
    resourceSetType: resourceSetTypeSchema,
    resources: resourcesSchema,
    tags: tagsSchema.optional(),
  },
  UpdateCell: { cells: stringListSchema },
  UpdateReadinessCheck: { resourceSetName: nameSchema },
  UpdateRecoveryGroup: { cells: stringListSchema },
  UpdateResourceSet: { resourceSetType: resourceSetTypeSchema, resources: resourcesSchema },
  GetArchitectureRecommendations: {
    maxResults: maxResultsSchema.optional(),
    nextToken: nextTokenSchema.optional(),
  },
  ListRules: {
    resourceType: z
      .string()
      .max(MAX_NAME)
      .regex(/^[A-Za-z0-9_:.-]+$/, { message: "must match [a-zA-Z0-9_:.-]+" })
      .optional(),
  },
  TagResource: { tags: tagsSchema },
};

/** Path field names of a template, following `#` fragment markers. */
function pathFields(path: string): string[] {
  const fields: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    fields.push(PARAM_FIELDS[name] ?? name);
  }
  const hash = path.indexOf("#");
  if (hash >= 0) {
    for (const key of path.slice(hash + 1).split("&")) {
      if (key.length > 0) {
        fields.push(PARAM_FIELDS[key] ?? key);
      }
    }
  }
  return fields;
}

/** Generates the strict input schema of one operation from its route row. */
export function inputSchemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of pathFields(endpoint.path)) {
    shape[field] = PARAM_SCHEMAS[field] ?? z.string().min(1).max(MAX_ARN);
  }
  if (PAGED.has(endpoint.operationId)) {
    Object.assign(shape, pagingShape);
  }
  Object.assign(shape, EXTRAS[endpoint.operationId] ?? {}, callHeaders);
  return z.object(shape).strict();
}

/** `CreateCell` becomes the tool name `create_cell`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `CreateCell` becomes the SDK method name `createCell`. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "success" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function sanitize(text: string): string {
  const scrubbed = text
    .replace(/(X-Amz-(?:Security-Token|Credential|Signature)=?)[^\s&,;"']+/gi, `$1${REDACTED}`)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, `$1${REDACTED}`)
    .replace(/(AKIA[0-9A-Z]{12})[0-9A-Z]{4}/g, `$1${REDACTED}`)
    .replace(
      /("\w*(?:token|secret|password|credential|authorization|signature)\w*"\s*:\s*)"?[^",}]*/gi,
      `$1"${REDACTED}"`
    );
  return scrubbed.length > MAX_MESSAGE_PREVIEW
    ? `${scrubbed.slice(0, MAX_MESSAGE_PREVIEW)}[TRUNCATED]`
    : scrubbed;
}

function redactBody(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth > 4) {
    return REDACTED;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 32).map((item) => redactBody(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redactBody(item, depth + 1);
  }
  return out;
}

function errorResult(error: unknown): McpToolResult {
  const message = sanitize(error instanceof Error ? cleanLabel(error.message) : "Unknown error");
  if (error instanceof Error && "status" in error && "body" in error) {
    const body = (error as { body?: unknown }).body;
    const status = (error as { status?: unknown }).status;
    const detail = body === undefined ? "" : ` ${sanitize(JSON.stringify(redactBody(body)))}`;
    return {
      content: [{ type: "text", text: `${String(status)}: ${message}${detail}` }],
      isError: true,
    };
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (hasForbiddenKeys(input) || depthOf(input) > MAX_INPUT_DEPTH) {
    return {
      content: [{ type: "text", text: "Invalid input: unsafe object shape" }],
      isError: true,
    };
  }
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

/** Invokes the SDK method installed for `operationId` with validated input. */
function dispatch(
  client: RecoveryReadinessClient,
  operationId: string,
  input: Record<string, unknown>
): Promise<unknown> {
  const surface = client as unknown as Record<
    string,
    ((payload: Record<string, unknown>) => Promise<unknown>) | undefined
  >;
  const invoke = surface[methodName(operationId)];
  if (typeof invoke !== "function") {
    throw new Error(`Missing SDK method for ${operationId}`);
  }
  return invoke.call(client, input);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RecoveryReadinessClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = inputSchemaFor(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: `Calls the AWS Route 53 Recovery Readiness ${endpoint.operationId} operation (${endpoint.method} ${endpoint.path}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown): Promise<McpToolResult> =>
        run(schema, input, (parsed) =>
          dispatch(client, endpoint.operationId, parsed as Record<string, unknown>)
        ),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RecoveryReadinessClient): McpServer {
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${sanitize(name)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}
