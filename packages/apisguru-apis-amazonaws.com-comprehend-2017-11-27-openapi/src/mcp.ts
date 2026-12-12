/**
 * Semantic MCP server for the Amazon Comprehend API (2017-11-27).
 *
 * Every OpenAPI operation becomes exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client. The whole
 * catalogue is generated from {@link OPERATIONS}, so the tool surface can
 * never drift from the endpoint manifest.
 *
 * Hostile input is neutralised at the MCP boundary: payloads are stripped of
 * `__proto__`/`constructor`/`prototype` keys, rejected when nested beyond
 * {@link MAX_PAYLOAD_DEPTH}, and validation failures are reported without
 * echoing attacker-controlled values back.
 */
import { z } from "zod";
import { jsonDepth, sanitizeJson } from "@factory/core/aws-json-hardening";
import { ComprehendClient, OPERATIONS, SDK_ENDPOINTS, methodName } from "./client";

/** Maximum nesting depth accepted for any MCP tool input. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum number of validation issues reported for one rejected call. */
const MAX_REPORTED_ISSUES = 5;

const languageCode = z
  .enum(["en", "es", "fr", "de", "it", "pt", "ar", "hi", "ja", "ko", "zh", "zh-TW"])
  .describe("Language of the input documents; all documents must share it.");
const syntaxLanguageCode = z
  .enum(["en", "es", "fr", "de", "it", "pt"])
  .describe("Language of the input documents, limited to the syntax-supported languages.");
const text = z.string().min(1).max(100_000).describe("UTF-8 text to analyze.");
const textList = z
  .array(text)
  .min(1)
  .max(25)
  .describe("Up to 25 UTF-8 documents, each at most 5 KB.");
const jobId = z
  .string()
  .min(1)
  .max(32)
  .describe("Identifier of the asynchronous job returned by a Start*Job operation.");
const nextToken = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque pagination token returned by a previous truncated response.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of results to return in each page (1-500).");
const arn = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Resource Name of the Comprehend resource.");
const roleArn = z
  .string()
  .min(20)
  .max(2048)
  .describe("ARN of the IAM role granting Comprehend access to the data.");
const clientRequestToken = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Idempotency token for the request.");
const tags = z.array(boundedJson("One tag.")).max(50).describe("Tags of the resource.");

/**
 * A free-form JSON object whose nesting depth is bounded, so a hostile
 * payload cannot exhaust the stack or the heap during validation.
 */
function boundedJson(label: string): z.ZodType<Record<string, unknown>> {
  return z
    .record(z.unknown())
    .superRefine((value, ctx) => {
      if (jsonDepth(value, MAX_PAYLOAD_DEPTH) > MAX_PAYLOAD_DEPTH) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} is nested too deeply` });
      }
    })
    .describe(label);
}

type Shape = Record<string, z.ZodTypeAny>;

const startShape: Shape = {
  InputDataConfig: boundedJson("Location and format of the input documents."),
  OutputDataConfig: boundedJson("Location where the results are written."),
  DataAccessRoleArn: roleArn,
  JobName: z.string().min(1).max(256).optional().describe("User generated name for the job."),
  ClientRequestToken: clientRequestToken,
  Tags: tags.optional(),
};

const START_WITHOUT_LANGUAGE = new Set([
  "StartDocumentClassificationJob",
  "StartDominantLanguageDetectionJob",
  "StartTopicsDetectionJob",
  "StartFlywheelIteration",
]);

/** Input shape of one operation, derived from its operationId family. */
function shapeFor(operationId: string): Shape {
  if (operationId.startsWith("BatchDetect")) {
    const shape: Shape = { TextList: textList };
    if (operationId !== "BatchDetectDominantLanguage") {
      shape.LanguageCode = operationId === "BatchDetectSyntax" ? syntaxLanguageCode : languageCode;
    }
    return shape;
  }
  if (operationId.startsWith("Detect")) {
    if (operationId === "DetectDominantLanguage") {
      return { Text: text };
    }
    if (operationId === "DetectEntities") {
      return {
        Text: text.optional(),
        LanguageCode: languageCode.optional(),
        EndpointArn: arn.optional(),
        Bytes: z.string().min(1).max(2_000_000).optional(),
        DocumentReaderConfig: boundedJson("Document reader configuration.").optional(),
      };
    }
    return {
      Text: text,
      LanguageCode: operationId === "DetectSyntax" ? syntaxLanguageCode : languageCode,
    };
  }
  if (operationId.startsWith("Start")) {
    const shape: Shape = { ...startShape };
    if (!START_WITHOUT_LANGUAGE.has(operationId)) {
      shape.LanguageCode = languageCode;
    }
    if (operationId === "StartEventsDetectionJob") {
      shape.TargetEventTypes = z.array(z.string().min(1).max(40)).min(1).max(100);
    }
    if (operationId === "StartPiiEntitiesDetectionJob") {
      shape.Mode = z.enum(["ONLY_REDACTION", "ONLY_OFFSETS"]);
      shape.RedactionConfig = boundedJson("PII redaction configuration.").optional();
    }
    return shape;
  }
  if (operationId.startsWith("List")) {
    return {
      NextToken: nextToken.optional(),
      MaxResults: maxResults.optional(),
      Filter: boundedJson("Filter applied to the listed resources.").optional(),
    };
  }
  if (operationId.includes("Job") && /^(Describe|Stop)/.test(operationId)) {
    return { JobId: jobId };
  }
  if (/^(Describe|Delete)/.test(operationId)) {
    const name = operationId.replace(/^(Describe|Delete)/, "");
    return { [`${name.replace("ResourcePolicy", "Resource")}Arn`]: arn };
  }
  if (operationId === "TagResource") {
    return { ResourceArn: arn, Tags: tags.min(1) };
  }
  if (operationId === "UntagResource") {
    return { ResourceArn: arn, TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50) };
  }
  if (/^(Put|Delete)ResourcePolicy$/.test(operationId)) {
    return {
      ResourceArn: arn,
      ResourcePolicy: z.string().min(1).max(20000).optional(),
      PolicyRevisionId: z.string().max(64).optional(),
    };
  }
  if (operationId.startsWith("Create") || operationId === "ImportModel") {
    return {
      Name: z.string().min(1).max(63).optional(),
      DataAccessRoleArn: roleArn.optional(),
      InputDataConfig: boundedJson("Input data configuration.").optional(),
      Tags: tags.optional(),
      ClientRequestToken: clientRequestToken,
    };
  }
  return {
    ResourceArn: arn.optional(),
    EndpointArn: arn.optional(),
    FlywheelArn: arn.optional(),
    DataAccessRoleArn: roleArn.optional(),
    ClientRequestToken: clientRequestToken,
  };
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ComprehendClient) => Promise<unknown>;
}

let sharedClient: ComprehendClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComprehendClient {
  if (sharedClient === null) {
    sharedClient = new ComprehendClient();
  }
  return sharedClient;
}

/**
 * Summarises a validation failure using issue paths and codes only, so
 * attacker-supplied values (which may contain credentials) never reach logs.
 */
export function describeIssues(toolName: string, error: z.ZodError): string {
  const parts = error.issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    return `${path} (${issue.code})`;
  });
  return `Invalid input for ${toolName}: ${parts.join(", ")}`;
}

/**
 * Strips prototype-polluting keys, bounds the nesting depth and validates the
 * payload without echoing it back.
 *
 * @throws Error when the payload is too deep or fails schema validation.
 */
export function parseToolInput<S extends z.ZodTypeAny>(
  toolName: string,
  schema: S,
  input: unknown
): z.infer<S> {
  const cleaned = sanitizeJson(input, MAX_PAYLOAD_DEPTH);
  if (jsonDepth(cleaned, MAX_PAYLOAD_DEPTH) > MAX_PAYLOAD_DEPTH) {
    throw new Error(`Invalid input for ${toolName}: payload is nested too deeply`);
  }
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    throw new Error(describeIssues(toolName, parsed.error));
  }
  return parsed.data as z.infer<S>;
}

type Invoke = (body: Record<string, unknown>) => Promise<unknown>;

const ENDPOINT_BY_OPERATION = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

function invoke(client: ComprehendClient, operationId: string): Invoke {
  const method = (client as unknown as Record<string, Invoke | undefined>)[methodName(operationId)];
  if (method === undefined) {
    throw new Error(`Missing client method for ${operationId}`);
  }
  return method.bind(client);
}

function buildTool(operationId: string): McpTool {
  const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`Missing endpoint for ${operationId}`);
  }
  const inputSchema = z.object(shapeFor(operationId)).passthrough();
  return {
    name: operationId,
    description: `${operationId} of the Amazon Comprehend API (POST ${endpoint.path}).`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: ComprehendClient): Promise<unknown> => {
      try {
        const parsed = parseToolInput(operationId, inputSchema, input) as Record<string, unknown>;
        return invoke(client ?? getSharedClient(), operationId)(parsed);
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error("Invalid input"));
      }
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: ComprehendClient
): Promise<unknown> {
  const entry = findTool(name);
  if (entry === undefined) {
    throw new Error("Unknown MCP tool");
  }
  return entry.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
  }));
}
