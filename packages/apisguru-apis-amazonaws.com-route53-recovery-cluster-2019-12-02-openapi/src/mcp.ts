/**
 * Semantic MCP server for the AWS Route 53 Recovery Cluster routing control
 * API (2019-12-02).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  Route53RecoveryClusterClient,
  type JsonObject,
  type RoutingControlState,
  type UpdateRoutingControlStateEntry,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9:./_-]*$/)
  .describe(
    "Amazon Resource Name, e.g. arn:aws:route53-recovery-control::123456789012:controlpanel/abc/routingcontrol/def."
  );

const routingControlStateSchema = z
  .enum(["On", "Off"])
  .describe("Routing control state; `On` sends traffic to a cell, `Off` stops it.");

const pageTokenSchema = z
  .string()
  .min(1)
  .max(8096)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of routing control objects to return.");

const safetyRulesSchema = z
  .array(arnSchema)
  .describe("ARNs of the safety rules to override for this state update.");

const stateEntrySchema: z.ZodType<UpdateRoutingControlStateEntry> = z
  .object({
    RoutingControlArn: arnSchema,
    RoutingControlState: routingControlStateSchema,
  })
  .describe("One routing control state entry.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Route53RecoveryClusterClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: Route53RecoveryClusterClient
  ) => Promise<unknown>;
}

let sharedClient: Route53RecoveryClusterClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Route53RecoveryClusterClient {
  if (sharedClient === null) {
    sharedClient = new Route53RecoveryClusterClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: Route53RecoveryClusterClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetRoutingControlState",
    description:
      "Get the state (`On` or `Off`) of a routing control hosted in a Route 53 ARC cluster.",
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.GetRoutingControlState",
    inputSchema: z.object({ RoutingControlArn: arnSchema }),
    handler: (input, client) => client.getRoutingControlState(input),
  }),
  defineTool({
    name: "ListRoutingControls",
    description:
      "List routing control names, ARNs and states, optionally scoped to one control panel.",
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.ListRoutingControls",
    inputSchema: z.object({
      ControlPanelArn: arnSchema.optional().describe("ARN of the control panel to list."),
      NextToken: pageTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listRoutingControls(input),
  }),
  defineTool({
    name: "UpdateRoutingControlState",
    description:
      "Set one routing control state to reroute traffic, optionally overriding safety rules.",
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlState",
    inputSchema: z.object({
      RoutingControlArn: arnSchema,
      RoutingControlState: routingControlStateSchema,
      SafetyRulesToOverride: safetyRulesSchema.optional(),
    }),
    handler: (input, client) => client.updateRoutingControlState(input),
  }),
  defineTool({
    name: "UpdateRoutingControlStates",
    description:
      "Set multiple routing control states in one call, optionally overriding safety rules.",
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlStates",
    inputSchema: z.object({
      UpdateRoutingControlStateEntries: z
        .array(stateEntrySchema)
        .min(1)
        .describe("Routing control state entries to apply."),
      SafetyRulesToOverride: safetyRulesSchema.optional(),
    }),
    handler: (input, client) => client.updateRoutingControlStates(input),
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
  client?: Route53RecoveryClusterClient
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

/** Routing control state, re-exported for tool consumers. */
export type RoutingControlStateValue = RoutingControlState;
