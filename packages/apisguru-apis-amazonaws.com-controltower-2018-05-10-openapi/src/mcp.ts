/**
 * Semantic MCP server for the AWS Control Tower API (2018-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ControlTowerClient,
  type DisableControlInput,
  type EnableControlInput,
  type GetControlOperationInput,
  type JsonObject,
  type ListEnabledControlsInput,
} from "./client";

const ARN_PATTERN = /^arn:aws[0-9a-zA-Z_\-:/]+$/;

const controlIdentifierSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(ARN_PATTERN, "Must be a control ARN, for example arn:aws:controltower:us-west-2::control/NAME")
  .describe(
    "The ARN of the control. Only strongly recommended and elective controls are permitted, with the exception of the Region deny guardrail."
  );

const targetIdentifierSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(ARN_PATTERN, "Must be an organizational unit ARN")
  .describe("The ARN of the organizational unit that owns the accounts the control applies to.");

const operationIdentifierSchema = z
  .string()
  .length(36)
  .regex(
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,
    "Must be a lowercase UUID"
  )
  .describe(
    "The ID of the asynchronous operation, which is used to track status. The operation is available for 90 days."
  );

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("The token to continue the list from a previous API call with the same parameters.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("How many results to return per API call, between 1 and 100.");

const controlOperationTypeSchema = z
  .enum(["ENABLE_CONTROL", "DISABLE_CONTROL"])
  .describe("One of ENABLE_CONTROL or DISABLE_CONTROL.");

const controlOperationStatusSchema = z
  .enum(["SUCCEEDED", "FAILED", "IN_PROGRESS"])
  .describe("One of IN_PROGRESS, SUCCEEDED, or FAILED.");

const controlOperationSchema = z
  .object({
    endTime: z.string().datetime().optional().describe("The time that the operation finished."),
    operationType: controlOperationTypeSchema.optional(),
    startTime: z.string().datetime().optional().describe("The time that the operation began."),
    status: controlOperationStatusSchema.optional(),
    statusMessage: z
      .string()
      .optional()
      .describe("If the operation result is FAILED, contains a message explaining why."),
  })
  .describe("An operation performed by the control.");

const enabledControlSummarySchema = z
  .object({
    controlIdentifier: controlIdentifierSchema.optional(),
  })
  .describe("A summary of an enabled control.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ControlTowerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly outputSchema?: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ControlTowerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly outputSchema?: z.ZodTypeAny;
  readonly handler: (
    input: z.infer<S>,
    client: ControlTowerClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: ControlTowerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ControlTowerClient {
  if (sharedClient === null) {
    sharedClient = new ControlTowerClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const tool: McpTool = {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ControlTowerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
  return spec.outputSchema === undefined ? tool : { ...tool, outputSchema: spec.outputSchema };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DisableControl",
    description:
      "Turns off a control on an organizational unit and starts an asynchronous delete operation.",
    method: "POST",
    path: "/disable-control",
    inputSchema: z.object({
      controlIdentifier: controlIdentifierSchema,
      targetIdentifier: targetIdentifierSchema,
    }),
    outputSchema: z.object({ operationIdentifier: operationIdentifierSchema }),
    handler: (input, client) => client.disableControl(input as DisableControlInput),
  }),
  defineTool({
    name: "EnableControl",
    description:
      "Activates a control on an organizational unit and starts an asynchronous create operation.",
    method: "POST",
    path: "/enable-control",
    inputSchema: z.object({
      controlIdentifier: controlIdentifierSchema,
      targetIdentifier: targetIdentifierSchema,
    }),
    outputSchema: z.object({ operationIdentifier: operationIdentifierSchema }),
    handler: (input, client) => client.enableControl(input as EnableControlInput),
  }),
  defineTool({
    name: "GetControlOperation",
    description:
      "Returns the status of a particular EnableControl or DisableControl operation, with a message in case of error.",
    method: "POST",
    path: "/get-control-operation",
    inputSchema: z.object({
      operationIdentifier: operationIdentifierSchema,
    }),
    outputSchema: z.object({ controlOperation: controlOperationSchema }),
    handler: (input, client) => client.getControlOperation(input as GetControlOperationInput),
  }),
  defineTool({
    name: "ListEnabledControls",
    description:
      "Lists the controls enabled by AWS Control Tower on the specified organizational unit and the accounts it contains.",
    method: "POST",
    path: "/list-enabled-controls",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      targetIdentifier: targetIdentifierSchema,
    }),
    outputSchema: z.object({
      enabledControls: z.array(enabledControlSummarySchema),
      nextToken: z
        .string()
        .optional()
        .describe("Retrieves the next page of results; empty means the end of the results."),
    }),
    handler: (input, client) => client.listEnabledControls(input as ListEnabledControlsInput),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ControlTowerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
