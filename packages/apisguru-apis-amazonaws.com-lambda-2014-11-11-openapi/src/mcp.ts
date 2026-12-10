import { z } from "zod";
import {
  ApiError,
  LambdaClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  type OperationId,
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

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the AWS Lambda API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-lambda-2014-11-11-openapi";
const SERVER_VERSION = "2014-11-11";

// ---------------------------------------------------------------------------
// Reusable schema fragments
// ---------------------------------------------------------------------------

const functionName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/, "Function names may only contain letters, digits, hyphen and underscore")
  .describe("The Lambda function name");

const roleArn = z
  .string()
  .min(1)
  .regex(
    /^arn:aws:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/,
    "Must be an IAM role ARN (arn:aws:iam::<account>:role/<name>)"
  )
  .describe("The ARN of the IAM role Lambda assumes");

const handler = z
  .string()
  .min(1)
  .regex(/^[a-zA-Z0-9./\-_]+$/, "Handler must be a module.export path")
  .describe("The function Lambda calls to begin execution (module.export)");

const description = z
  .string()
  .min(0)
  .max(256)
  .describe("A short, user-defined function description");

const timeout = z
  .number()
  .int()
  .min(1)
  .max(60)
  .describe("Execution time in seconds before Lambda terminates the function");

const memorySize = z
  .number()
  .int()
  .min(128)
  .max(1024)
  .describe("Memory in MB allocated to the function (multiple of 64)");

const stringMap = z.record(z.string()).describe("A map of string keys to string values");

const eventSourceConfiguration = z
  .object({
    UUID: z.string().optional(),
    BatchSize: z.number().int().optional(),
    EventSource: z.string().optional(),
    FunctionName: functionName.optional(),
    Parameters: stringMap.optional(),
    Role: roleArn.optional(),
    LastModified: z.string().optional(),
    IsActive: z.boolean().optional(),
    Status: z.string().optional(),
  })
  .strict()
  .describe("A mapping between an event source stream and a Lambda function");

const functionConfiguration = z
  .object({
    FunctionName: functionName.optional(),
    FunctionARN: z.string().optional(),
    ConfigurationId: z.string().optional(),
    Runtime: z.enum(["nodejs"]).optional(),
    Role: roleArn.optional(),
    Handler: handler.optional(),
    Mode: z.enum(["event"]).optional(),
    CodeSize: z.number().int().optional(),
    Description: description.optional(),
    Timeout: timeout.optional(),
    MemorySize: memorySize.optional(),
    LastModified: z.string().optional(),
  })
  .strict()
  .describe("Metadata describing a Lambda function");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Drop undefined entries so query strings stay minimal. */
function compactQuery(input: Readonly<Record<string, unknown>>): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    }
  }
  return query;
}

/** Split a tool input into SDK call pieces. */
interface CallPlan {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, string | number>;
  readonly body: unknown;
}

function defaultPlan(input: Readonly<Record<string, unknown>>, hasBody: boolean): CallPlan {
  const pathParams: Record<string, string> = {};
  for (const key of ["FunctionName", "UUID"]) {
    const value = input[key];
    if (typeof value === "string") {
      pathParams[key] = value;
    }
  }
  const query = compactQuery(input);
  for (const key of Object.keys(pathParams)) {
    delete query[key];
  }
  const body = hasBody ? input : undefined;
  return { pathParams, query, body };
}

// ---------------------------------------------------------------------------
// Tool catalogue
// ---------------------------------------------------------------------------

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link OPERATION_IDS}.
 */
export function createMcpTools(client: LambdaClient): readonly McpTool[] {
  function build<Schema extends z.ZodTypeAny>(
    operationId: OperationId,
    toolName: string,
    toolDescription: string,
    schema: Schema,
    plan: (input: Readonly<Record<string, unknown>>) => CallPlan
  ): McpTool {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return {
      name: toolName,
      description: toolDescription,
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                .join("; ")
            )
          );
        }
        const data = parsed.data as Readonly<Record<string, unknown>>;
        const call = plan(data);
        try {
          const result = await client.request(operationId, {
            pathParams: call.pathParams,
            query: call.query,
            body: call.body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  }

  return [
    build(
      "AddEventSource",
      "add_event_source",
      "Identify a Kinesis or DynamoDB stream as an event source for a Lambda function.",
      z
        .object({
          EventSource: z.string().min(1).describe("ARN of the stream acting as event source"),
          FunctionName: functionName,
          Role: roleArn,
          BatchSize: z.number().int().min(1).optional().describe("Records per invocation"),
          Parameters: stringMap.optional(),
        })
        .strict(),
      (input) => ({ pathParams: {}, query: {}, body: input })
    ),
    build(
      "ListEventSources",
      "list_event_sources",
      "List the event source mappings of a function or stream.",
      z
        .object({
          EventSource: z.string().min(1).optional().describe("ARN of the stream"),
          FunctionName: functionName.optional(),
          Marker: z.string().optional().describe("Pagination token from a previous call"),
          MaxItems: z.number().int().min(1).max(10000).optional(),
        })
        .strict(),
      (input) => ({ pathParams: {}, query: compactQuery(input), body: undefined })
    ),
    build(
      "DeleteFunction",
      "delete_function",
      "Delete the code and configuration of a Lambda function.",
      z.object({ FunctionName: functionName }).strict(),
      (input) => defaultPlan(input, false)
    ),
    build(
      "GetFunction",
      "get_function",
      "Return the configuration of a function plus a presigned URL for its .zip code.",
      z.object({ FunctionName: functionName }).strict(),
      (input) => defaultPlan(input, false)
    ),
    build(
      "GetEventSource",
      "get_event_source",
      "Return the configuration of one event source mapping.",
      z.object({ UUID: z.string().min(1).describe("Lambda-assigned event source mapping ID") }).strict(),
      (input) => defaultPlan(input, false)
    ),
    build(
      "RemoveEventSource",
      "remove_event_source",
      "Remove an event source mapping so Lambda stops invoking the function.",
      z.object({ UUID: z.string().min(1).describe("Event source mapping ID") }).strict(),
      (input) => defaultPlan(input, false)
    ),
    build(
      "GetFunctionConfiguration",
      "get_function_configuration",
      "Return the configuration information of a Lambda function.",
      z.object({ FunctionName: functionName }).strict(),
      (input) => defaultPlan(input, false)
    ),
    build(
      "UpdateFunctionConfiguration",
      "update_function_configuration",
      "Update the configuration parameters of an existing Lambda function.",
      z
        .object({
          FunctionName: functionName,
          Role: roleArn.optional(),
          Handler: handler.optional(),
          Description: description.optional(),
          Timeout: timeout.optional(),
          MemorySize: memorySize.optional(),
        })
        .strict(),
      (input) => defaultPlan(input, false)
    ),
    build(
      "InvokeAsync",
      "invoke_async",
      "Invoke a function asynchronously with a JSON payload.",
      z
        .object({
          FunctionName: functionName,
          InvokeArgs: z.string().describe("JSON passed to the function as input"),
        })
        .strict(),
      (input) => {
        const plan = defaultPlan(input, false);
        return { ...plan, body: { InvokeArgs: input.InvokeArgs } };
      }
    ),
    build(
      "ListFunctions",
      "list_functions",
      "List the Lambda functions of the account with their configuration.",
      z
        .object({
          Marker: z.string().optional().describe("Pagination token from a previous call"),
          MaxItems: z.number().int().min(1).max(10000).optional(),
        })
        .strict(),
      (input) => ({ pathParams: {}, query: compactQuery(input), body: undefined })
    ),
    build(
      "UploadFunction",
      "upload_function",
      "Create or update a Lambda function with a .zip archive of its code.",
      z
        .object({
          FunctionName: functionName,
          Runtime: z.enum(["nodejs"]).describe("Runtime environment"),
          Role: roleArn,
          Handler: handler,
          Mode: z.enum(["event"]).describe("Invocation mode"),
          Description: description.optional(),
          Timeout: timeout.optional(),
          MemorySize: memorySize.optional(),
          FunctionZip: z.string().min(1).describe("Base64 .zip archive of the function code"),
        })
        .strict(),
      (input) => {
        const plan = defaultPlan(input, false);
        return { ...plan, body: { FunctionZip: input.FunctionZip } };
      }
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LambdaClient): McpServer {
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
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LambdaClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LambdaClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;

export { eventSourceConfiguration, functionConfiguration };
