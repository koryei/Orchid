/**
 * Semantic MCP server for the Azure Event Hubs API: one strict Zod-validated
 * tool per OpenAPI operation, generated from the route table so the schemas
 * and handlers never drift from the SDK surface.
 */
import { z } from "zod";
import { ApiError, EventHubClientBase } from "./client-impl";
import { BODY, PAGED, ROUTES } from "./routes";
import { BODY_SCHEMAS } from "./schemas";
import { guardPayload, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Event Hubs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_ERROR_TEXT = 512;
const MAX_ISSUES = 8;

/**
 * A path parameter must stay a single URL segment: no separators, no dot
 * segments and no control characters (which would enable CRLF injection).
 */
const SAFE_SEGMENT = /^[^/\\\u0000-\u001f\u007f]+$/;

function segment(min: number, max: number, description: string): z.ZodString {
  return z.string().min(min).max(max).regex(SAFE_SEGMENT).describe(description);
}

/** Bounded path-parameter schema of each ARM scope segment. */
const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: segment(1, 64, "Subscription credentials that uniquely identify an Azure subscription."),
  resourceGroupName: segment(1, 90, "Name of the resource group within the Azure subscription."),
  namespaceName: segment(6, 50, "The Event Hubs namespace name."),
  eventHubName: segment(1, 50, "The Event Hub name."),
  authorizationRuleName: segment(1, 50, "The authorization rule name."),
  alias: segment(1, 50, "The disaster recovery configuration (alias) name."),
  consumerGroupName: segment(1, 50, "The consumer group name."),
  sku: segment(1, 50, "The SKU type."),
};

const pagingShape = {
  skip: z.number().int().min(0).max(1000).optional().describe("Offset of the first result."),
  top: z.number().int().min(1).max(1000).optional().describe("Maximum number of results to return."),
};

/** A JSON object body, pre-screened for polluting keys, depth and size. */
function jsonBody(description: string): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      const problem = guardPayload(value);
      if (problem !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
        return;
      }
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "expected a JSON object" });
      }
    })
    .describe(description);
}

/** Strict body schema of one operation: the declared schema, or any JSON object. */
function bodySchema(operationId: string): z.ZodTypeAny {
  return BODY_SCHEMAS[operationId] ?? jsonBody("JSON request body of the operation.");
}

/** Placeholder names of a path template, in declaration order. */
function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `EventHubs_ListByNamespace` -> `event_hubs_list_by_namespace`, the MCP naming convention. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `EventHubs_ListByNamespace` -> `Event hubs list by namespace`, used in descriptions. */
function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const message = redactSecrets(raw).slice(0, MAX_ERROR_TEXT);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const hostile = guardPayload(input);
  if (hostile !== undefined) {
    return errorResult(new Error(hostile));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(
        parsed.error.issues
          .slice(0, MAX_ISSUES)
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ")
      )
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Strict Zod schema of one route: path parameters, paging fields or a JSON body. */
function buildInputSchema(path: string, shape: string, operationId: string): z.ZodObject<z.ZodRawShape> {
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    fields[name] = PATH_PARAMS[name] ?? segment(1, 256, `Path parameter {${name}}`);
  }
  if (shape === PAGED) {
    Object.assign(fields, pagingShape);
  }
  if (shape === BODY) {
    fields["body"] = bodySchema(operationId);
  }
  return z.object(fields).strict();
}

/** Positional arguments of one SDK method call, in route-table order. */
function methodArgs(path: string, shape: string, input: Record<string, unknown>): readonly unknown[] {
  const args: unknown[] = pathParamNames(path).map((name) => input[name]);
  if (shape === BODY) {
    args.push(input["body"]);
  }
  if (shape === PAGED) {
    args.push({ skip: input["skip"], top: input["top"] });
  }
  return args;
}

type Callable = (...args: unknown[]) => Promise<unknown>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EventHubClientBase): readonly McpTool[] {
  return ROUTES.map(([name, method, path, shape, operationId]): McpTool => {
    const inputSchema = buildInputSchema(path, shape, operationId);
    return {
      name: toolName(operationId),
      description: `${humanize(operationId)}: ${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema,
      handler: (input: unknown) =>
        run(inputSchema, input, async (parsed: Record<string, unknown>) => {
          const call = (client as unknown as Record<string, Callable>)[name];
          if (call === undefined) {
            throw new Error(`Unknown operation: ${name}`);
          }
          return call.apply(client, methodArgs(path, shape, parsed) as unknown[]);
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EventHubClientBase): McpServer {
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
        const safeName = name.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 64);
        return { content: [{ type: "text", text: `Unknown tool: ${safeName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EventHubClientBase());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EventHubClientBase());
