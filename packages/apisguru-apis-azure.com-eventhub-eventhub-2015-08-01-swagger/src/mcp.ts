import { z } from "zod";
import { ApiError, OrchidClient, redact, type ClientOptions } from "./client";
import { ROUTES, parseRoute, pathParams } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Azure Event Hubs RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-2015-08-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_NODES = 2_000;
const MAX_INPUT_DEPTH = 12;

/** Upper bound of every path parameter, keyed by parameter name. */
const PARAM_LIMITS: Readonly<Record<string, number>> = {
  subscriptionId: 200,
  resourceGroupName: 90,
  namespaceName: 50,
  eventHubName: 50,
  authorizationRuleName: 50,
  consumerGroupName: 50,
};

/** Body fields accepted on top of the path parameters, keyed by operation id. */
const BODY_FIELDS: Readonly<Record<string, readonly string[]>> = {
  Namespaces_CheckNameAvailability: ["name"],
  Namespaces_Update: ["tags"],
  Namespaces_CreateOrUpdate: ["location", "tags"],
  Namespaces_CreateOrUpdateAuthorizationRule: ["rights"],
  Namespaces_RegenerateKeys: ["policykey"],
  EventHubs_CreateOrUpdate: ["location"],
  EventHubs_CreateOrUpdateAuthorizationRule: ["rights"],
  EventHubs_RegenerateKeys: ["policykey"],
  ConsumerGroups_CreateOrUpdate: ["location", "userMetadata"],
};

/**
 * A bounded, control-character free string. Length caps keep validation
 * linear in the input size, so no regex can be driven into ReDoS.
 */
const safeString = (max: number, label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), `${label} must not contain control characters`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal`)
    .refine((value) => !value.includes("/") && !value.includes("\\"), `${label} must not contain path separators`);

const apiVersionSchema = safeString(32, "apiVersion")
  .optional()
  .describe("Client API version query parameter, e.g. 2015-08-01");

const FIELD_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  name: safeString(50, "name").describe("Name of the entity"),
  location: z.string().min(1).max(64).describe("Data center location"),
  tags: z
    .record(z.string().min(1).max(64), z.string().max(256))
    .refine((tags) => Object.keys(tags).length <= 50, "at most 50 tags")
    .describe("Resource tags"),
  rights: z
    .array(z.enum(["Manage", "Send", "Listen"]))
    .max(3)
    .describe("The rights associated with the rule"),
  policykey: z.enum(["PrimaryKey", "SecondaryKey"]).describe("Key that needs to be regenerated"),
  userMetadata: z.string().max(1024).describe("The user metadata"),
};

/** Tool name of an operation id: `EventHubs_ListAll` becomes `event_hubs_list_all`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/**
 * Cheap pre-parse guard: rejects oversized or deeply nested payloads before
 * Zod walks them, so a hostile caller cannot trigger quadratic work.
 */
function assertBoundedInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return `Input rejected: more than ${MAX_INPUT_NODES} nodes`;
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      return `Input rejected: nesting deeper than ${MAX_INPUT_DEPTH} levels`;
    }
    const current = item.value;
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const entry of Object.values(current)) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
  return null;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: redact(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: redact(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

/** Build the strict Zod input schema of one operation from its path template. */
function buildSchema(path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { apiVersion: apiVersionSchema };
  for (const name of pathParams(path)) {
    const limit = PARAM_LIMITS[name] ?? 100;
    shape[name] = safeString(limit, name).describe(`Path parameter ${name}`);
  }
  for (const field of BODY_FIELDS[operationId] ?? []) {
    const schema = FIELD_SCHEMAS[field];
    if (schema !== undefined) {
      shape[field] = schema.optional();
    }
  }
  return z.object(shape).strict();
}

/** Extract the JSON request body of an operation from its parsed input. */
function buildBody(operationId: string, parsed: Record<string, unknown>): unknown {
  const fields = BODY_FIELDS[operationId];
  if (fields === undefined) {
    return undefined;
  }
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    if (parsed[field] !== undefined) {
      body[field] = parsed[field];
    }
  }
  return Object.keys(body).length > 0 ? body : undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((row) => {
    const endpoint = parseRoute(row);
    const inputSchema = buildSchema(endpoint.path, endpoint.operationId);
    const name = toolName(endpoint.operationId);
    return {
      name,
      description: `Executes ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const bounded = assertBoundedInput(input);
        if (bounded !== null) {
          return { content: [{ type: "text", text: bounded }], isError: true };
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        try {
          const result = await client.call(endpoint.operationId, {
            ...values,
            body: buildBody(endpoint.operationId, values),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: redact(`Unknown tool: ${name}`) }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
