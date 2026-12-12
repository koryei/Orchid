import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "./client";
import { API_ROWS, hasBody, pathNamesOf, queryFields, toolName, type ApiRow } from "./endpoints";
import type { Budget } from "./types";

export { SDK_ENDPOINTS };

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

/** Semantic MCP server exposing every operation of the Consumption RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-05-01-swagger";
const SERVER_VERSION = "0.0.1";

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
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

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2019-05-01");

/** Zod schema of one path or query parameter, derived from its name. */
function paramSchema(name: string): z.ZodTypeAny {
  if (name === "grain") {
    return z.enum(["daily", "monthly"]).describe("Can be daily or monthly");
  }
  if (name === "metric") {
    return z
      .enum(["actualcost", "amortizedcost", "usage"])
      .describe("Selects the type of cost/usage records returned");
  }
  if (name === "top") {
    return z.number().int().min(1).max(1000).describe("Maximum number of results to return");
  }
  if (name === "scope") {
    return z
      .string()
      .min(1)
      .describe(
        "The scope associated with the operation, e.g. subscriptions/{subscriptionId} or " +
          "providers/Microsoft.Billing/billingAccounts/{billingAccountId}"
      );
  }
  return z.string().min(1).describe(`Value of ${name}`);
}

const budgetBodySchema: z.ZodType<Budget> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    eTag: z.string().optional(),
    properties: z
      .object({
        amount: z.number(),
        category: z.enum(["Cost", "Usage"]),
        timeGrain: z.enum([
          "Monthly",
          "Quarterly",
          "Annually",
          "BillingMonth",
          "BillingQuarter",
          "BillingAnnual",
        ]),
        timePeriod: z
          .object({
            startDate: z.string().min(1),
            endDate: z.string().min(1).optional(),
          })
          .strict(),
        currentSpend: z
          .object({ amount: z.number().optional(), unit: z.string().optional() })
          .strict()
          .optional(),
        filters: z
          .object({
            meters: z.array(z.string()).max(10).optional(),
            resourceGroups: z.array(z.string()).max(10).optional(),
            resources: z.array(z.string()).max(10).optional(),
            tags: z.record(z.array(z.string())).optional(),
          })
          .strict()
          .optional(),
        notifications: z
          .record(
            z
              .object({
                enabled: z.boolean(),
                operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
                threshold: z.number(),
                contactEmails: z.array(z.string().min(1)).min(1).max(50),
                contactGroups: z.array(z.string().min(1)).max(50).optional(),
                contactRoles: z.array(z.string().min(1)).optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

/** Builds the strict input schema of one operation from its table row. */
function buildSchema(row: ApiRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNamesOf(row)) {
    shape[name] = paramSchema(name);
  }
  for (const field of queryFields(row)) {
    shape[field.param] = field.required ? paramSchema(field.param) : paramSchema(field.param).optional();
  }
  if (hasBody(row)) {
    shape.body = budgetBodySchema;
  }
  shape.apiVersion = apiVersionSchema;
  return z.object(shape).strict();
}

/** Binds one table row to a client as an MCP tool. */
function defineTool(client: OrchidClient, row: ApiRow): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = buildSchema(row);
  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      try {
        return textResult(await client.invoke(operationId, values));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return API_ROWS.map((row) => defineTool(client, row));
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
