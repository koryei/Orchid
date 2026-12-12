/**
 * Zod input schemas and result helpers of the Service Bus MCP server.
 *
 * One schema per operation is assembled from the `{placeholders}` of its path
 * template plus the optional query parameters, so no schema is typed by hand.
 */
import { z } from "zod";
import { ApiError } from "./client";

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

/** Semantic MCP server exposing every operation of the Service Bus management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Server identity of the generated MCP surface. */
export const SERVER_NAME = "apisguru-apis-azure.com-servicebus-2017-04-01-swagger";
export const SERVER_VERSION = "0.0.1";

export const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-01");

export const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify a Microsoft Azure subscription");

export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Resource group within the Azure subscription");

export const namespaceNameSchema = z
  .string()
  .min(6)
  .max(50)
  .describe("The Service Bus namespace name");

export const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The authorization rule name");

export const aliasSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The Disaster Recovery configuration (alias) name");

export const configNameSchema = z
  .enum(["$default"])
  .describe('The configuration name. Should always be "$default"');

export const queueNameSchema = z.string().min(1).describe("The queue name");

export const topicNameSchema = z.string().min(1).describe("The topic name");

export const subscriptionNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The subscription name");

export const ruleNameSchema = z.string().min(1).max(50).describe("The rule name");

export const skuSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The sku type, e.g. Basic, Standard or Premium");

export const availabilityNameSchema = z
  .string()
  .min(1)
  .describe("The namespace name whose availability should be checked");

export const skipSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe("Skip token used to continue a previously returned partial result");

export const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return");

export const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body sent to the management API");

export const keysBodySchema = z
  .object({
    keyType: z.enum(["PrimaryKey", "SecondaryKey"]).describe("The access key to regenerate"),
    key: z.string().optional().describe("Optional replacement key value"),
  })
  .strict()
  .describe("Parameters supplied to regenerate the authorization rule keys");

export const rightsBodySchema = z
  .object({
    properties: z
      .object({
        rights: z.array(z.enum(["Manage", "Send", "Listen"])).min(1),
      })
      .strict()
      .optional(),
    name: z.string().optional(),
    id: z.string().optional(),
    type: z.string().optional(),
  })
  .describe("Shared access authorization rule payload");

/** Schema of one `{placeholder}` of a path template. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  authorizationRuleName: authorizationRuleNameSchema,
  alias: aliasSchema,
  configName: configNameSchema,
  queueName: queueNameSchema,
  topicName: topicNameSchema,
  subscriptionName: subscriptionNameSchema,
  ruleName: ruleNameSchema,
  sku: skuSchema,
};

/** Schema of a path parameter, defaulting to a non-empty string. */
export function pathParamSchema(name: string): z.ZodTypeAny {
  return PATH_SCHEMAS[name] ?? z.string().min(1).describe(`The ${name} path parameter`);
}

/** Wrap a successful tool payload as JSON text content. */
export function textResult(data: unknown): McpToolResult {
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

/** Wrap a validation or transport failure as an error tool result. */
export function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}
