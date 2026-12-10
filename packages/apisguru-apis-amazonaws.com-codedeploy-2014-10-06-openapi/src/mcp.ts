/**
 * Semantic MCP server for AWS CodeDeploy (2014-10-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CodeDeployClient, type JsonObject, type RequestOptions } from "./client";
import { OPERATIONS, operationPath, type OperationId } from "./operations";

/** A JSON scalar as accepted by AWS JSON 1.1 request bodies. */
const jsonScalar = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/** A JSON value of arbitrary nesting. */
export type JsonValue = z.infer<typeof jsonScalar> | JsonValue[] | { [key: string]: JsonValue };

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([jsonScalar, z.array(jsonValue), z.record(jsonValue)])
);

/** Any JSON object payload. */
const jsonObject: z.ZodType<JsonObject> = z.record(jsonValue);

/** Non-blank string helper. */
const nonBlank = (describe: string, max = 1024): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/.*\S.*/, "must contain a non-whitespace character")
    .describe(describe);

const stringSchema = nonBlank("A non-blank string value.", 2048);
const stringListSchema = z.array(stringSchema).describe("A list of string values.");
const objectListSchema = z
  .array(jsonObject)
  .describe("A list of structured JSON objects.");
const tagListSchema = z
  .array(z.object({ Key: stringSchema, Value: stringSchema.optional() }).strict())
  .describe("A list of key/value tags.");
const booleanSchema = z.boolean().describe("A boolean flag.");
const objectSchema = jsonObject.describe("A structured JSON object payload.");

/** Schema families used by the request bodies of the CodeDeploy API. */
type FieldKind = "string" | "stringList" | "objectList" | "tagList" | "boolean" | "object";

const STRING_FIELDS = new Set([
  "applicationName",
  "applyImmediately",
  "autoRollbackEnabled",
  "computePlatform",
  "currentDeploymentGroupName",
  "deployed",
  "deploymentConfigName",
  "deploymentGroupName",
  "deploymentId",
  "deploymentWaitType",
  "description",
  "externalId",
  "fileExistsBehavior",
  "iamSessionArn",
  "iamUserArn",
  "instanceId",
  "instanceName",
  "lifecycleEventHookExecutionId",
  "newApplicationName",
  "newDeploymentGroupName",
  "nextToken",
  "NextToken",
  "outdatedInstancesStrategy",
  "registrationStatus",
  "ResourceArn",
  "s3Bucket",
  "s3KeyPrefix",
  "serviceRoleArn",
  "sortBy",
  "sortOrder",
  "status",
  "targetId",
  "tokenName",
]);

const BOOLEAN_FIELDS = new Set([
  "autoRollbackEnabled",
  "ignoreApplicationStopFailures",
  "updateOutdatedInstancesOnly",
]);

const STRING_LIST_FIELDS = new Set([
  "applicationNames",
  "autoScalingGroups",
  "deploymentGroupNames",
  "deploymentIds",
  "includeOnlyStatuses",
  "instanceIds",
  "instanceNames",
  "instanceStatusFilter",
  "instanceTypeFilter",
  "TagKeys",
  "targetIds",
]);

const OBJECT_LIST_FIELDS = new Set([
  "ec2TagFilters",
  "ecsServices",
  "onPremisesInstanceTagFilters",
  "revisions",
  "tagFilters",
  "triggerConfigurations",
]);

function fieldKind(name: string): FieldKind {
  if (name === "tags" || name === "Tags") return "tagList";
  if (BOOLEAN_FIELDS.has(name)) return "boolean";
  if (STRING_LIST_FIELDS.has(name)) return "stringList";
  if (OBJECT_LIST_FIELDS.has(name)) return "objectList";
  if (STRING_FIELDS.has(name)) return "string";
  return "object";
}

function fieldSchema(name: string, required: boolean): z.ZodTypeAny {
  let schema: z.ZodTypeAny;
  switch (fieldKind(name)) {
    case "string":
      schema = stringSchema;
      break;
    case "stringList":
      schema = stringListSchema;
      break;
    case "objectList":
      schema = objectListSchema;
      break;
    case "tagList":
      schema = tagListSchema;
      break;
    case "boolean":
      schema = booleanSchema;
      break;
    default:
      schema = objectSchema;
      break;
  }
  return required ? schema : schema.optional();
}

function requestSchema(
  operationId: OperationId,
  required: readonly string[],
  optional: readonly string[]
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of required) {
    shape[name] = fieldSchema(name, true);
  }
  for (const name of optional) {
    shape[name] = fieldSchema(name, false);
  }
  return z.object(shape).strict().describe(`Request body of the ${operationId} operation.`);
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodeDeployClient;
  readonly options?: RequestOptions;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeDeployClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeDeployClient) => Promise<unknown>;
}

let sharedClient: CodeDeployClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeDeployClient {
  if (sharedClient === null) {
    sharedClient = new CodeDeployClient();
  }
  return sharedClient;
}

/** Replaces the default client (useful for tests and custom transports). */
export function setSharedClient(client: CodeDeployClient | null): void {
  sharedClient = client;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CodeDeployClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function buildTool(operationId: OperationId): McpTool {
  const op = OPERATIONS.find((entry) => entry.operationId === operationId);
  if (op === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return defineTool({
    name: operationId,
    description: op.description,
    method: "POST",
    path: operationPath(operationId),
    inputSchema: requestSchema(operationId, op.required, op.optional),
    handler: (input, client) => client.invoke(operationId, input as JsonObject),
  });
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((op) => buildTool(op.operationId));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validated against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CodeDeployClient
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
