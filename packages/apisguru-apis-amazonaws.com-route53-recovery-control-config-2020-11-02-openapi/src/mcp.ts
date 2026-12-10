/**
 * Semantic MCP server for AWS Route53 Recovery Control Config (2020-11-02).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { RecoveryControlConfigClient, type JsonObject } from "./client";
import { makeHandler } from "./define-tool";

/** ARN-shaped identifier used by path parameters and body fields. */
const arn = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9:/_.-]+$/)
  .describe("Amazon Resource Name (ARN) of the resource.");

/** Path-parameter ARN accepted by delete and describe operations. */
const pathArn = arn.describe("Amazon Resource Name (ARN) of the target resource.");

/** Non-whitespace name, `^\\S+$`, 1-64 characters. */
const resourceName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^\S+$/)
  .describe("Name of the resource; any non-white space character, up to 64 characters.");

/** Idempotency token accepted by create operations. */
const clientToken = z
  .string()
  .min(1)
  .max(64)
  .regex(/^\S+$/)
  .optional()
  .describe("Unique, case-sensitive idempotency token of up to 64 ASCII characters.");

/** Tag key to tag value map. */
const tagMap = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tags associated with the resource, as a key to value map.");

const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Number of objects to return with this call, between 1 and 1000.");

const nextToken = z
  .string()
  .min(1)
  .max(8096)
  .optional()
  .describe("Token that identifies which batch of results you want to see.");

const ruleConfig = z
  .object({
    Inverted: z.boolean().describe("Logical negation of the rule."),
    Threshold: z.number().int().describe("Value of N when the rule type is ATLEAST."),
    Type: z.enum(["ATLEAST", "AND", "OR"]).describe("Rule type: ATLEAST, AND or OR."),
  })
  .describe("Criteria that determines how many routing control states must be ON.");

const newAssertionRule = z
  .object({
    AssertedControls: z
      .array(arn)
      .min(1)
      .describe("Routing controls evaluated to decide whether a state change is allowed."),
    ControlPanelArn: arn.describe("ARN of the control panel that holds the rule."),
    Name: resourceName,
    RuleConfig: ruleConfig,
    WaitPeriodMs: z
      .number()
      .int()
      .min(0)
      .describe("Evaluation period in milliseconds during which requests fail."),
  })
  .describe("A new assertion rule for a control panel.");

const newGatingRule = z
  .object({
    ControlPanelArn: arn.describe("ARN of the control panel that holds the rule."),
    GatingControls: z
      .array(arn)
      .min(1)
      .describe("Routing controls evaluated by the rule configuration."),
    Name: resourceName,
    RuleConfig: ruleConfig,
    TargetControls: z
      .array(arn)
      .min(1)
      .describe("Routing controls that can only change when the rule evaluates to true."),
    WaitPeriodMs: z
      .number()
      .int()
      .min(0)
      .describe("Evaluation period in milliseconds during which requests fail."),
  })
  .describe("A new gating rule for a control panel.");

const assertionRuleUpdate = z
  .object({
    Name: resourceName,
    SafetyRuleArn: arn.describe("ARN of the assertion rule."),
    WaitPeriodMs: z.number().int().min(0).describe("Evaluation period in milliseconds."),
  })
  .describe("An update to an assertion rule: name and wait period only.");

const gatingRuleUpdate = z
  .object({
    Name: resourceName,
    SafetyRuleArn: arn.describe("ARN of the gating rule."),
    WaitPeriodMs: z.number().int().min(0).describe("Evaluation period in milliseconds."),
  })
  .describe("An update to a gating rule: name and wait period only.");

/** Context handed to every MCP tool handler. */
export type McpToolContext = {
  readonly client: RecoveryControlConfigClient;
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export type McpTool = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RecoveryControlConfigClient) => Promise<unknown>;
};

type ToolSpec<S extends z.ZodTypeAny> = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly invoke: (input: z.infer<S>, client: RecoveryControlConfigClient) => Promise<unknown>;
};

let sharedClient: RecoveryControlConfigClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RecoveryControlConfigClient {
  if (sharedClient === null) {
    sharedClient = new RecoveryControlConfigClient();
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
    handler: makeHandler(
      spec.inputSchema,
      (client?: RecoveryControlConfigClient) => client ?? getSharedClient(),
      spec.invoke
    ),
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCluster",
    description:
      "Create a new cluster: a set of redundant Regional endpoints against which you can run API calls to update or get the state of one or more routing controls.",
    method: "POST",
    path: "/cluster",
    inputSchema: z.object({
      ClusterName: resourceName.describe("The name of the cluster."),
      ClientToken: clientToken,
      Tags: tagMap.optional(),
    }),
    invoke: (input, client) => client.createCluster(input),
  }),
  defineTool({
    name: "ListClusters",
    description: "Returns an array of all the clusters in an account.",
    method: "GET",
    path: "/cluster",
    inputSchema: z.object({ MaxResults: maxResults, NextToken: nextToken }),
    invoke: (input, client) =>
      client.listClusters({ maxResults: input.MaxResults, nextToken: input.NextToken }),
  }),
  defineTool({
    name: "CreateControlPanel",
    description:
      "Creates a new control panel: a group of routing controls that can be changed together in a single transaction.",
    method: "POST",
    path: "/controlpanel",
    inputSchema: z.object({
      ClusterArn: arn.describe("ARN of the cluster for the control panel."),
      ControlPanelName: resourceName.describe("The name of the control panel."),
      ClientToken: clientToken,
      Tags: tagMap.optional(),
    }),
    invoke: (input, client) => client.createControlPanel(input),
  }),
  defineTool({
    name: "UpdateControlPanel",
    description:
      "Updates a control panel. The only update you can make is to change the name of the control panel.",
    method: "PUT",
    path: "/controlpanel",
    inputSchema: z.object({
      ControlPanelArn: arn.describe("ARN of the control panel."),
      ControlPanelName: resourceName.describe("The new name of the control panel."),
    }),
    invoke: (input, client) => client.updateControlPanel(input),
  }),
  defineTool({
    name: "CreateRoutingControl",
    description:
      "Creates a new routing control, a two-state (ON/OFF) construct that can be mapped to a Route 53 health check to control traffic routing.",
    method: "POST",
    path: "/routingcontrol",
    inputSchema: z.object({
      ClusterArn: arn.describe("ARN of the cluster that includes the routing control."),
      RoutingControlName: resourceName.describe("The name of the routing control."),
      ClientToken: clientToken,
      ControlPanelArn: arn
        .optional()
        .describe("ARN of the control panel that includes the routing control."),
    }),
    invoke: (input, client) => client.createRoutingControl(input),
  }),
  defineTool({
    name: "UpdateRoutingControl",
    description:
      "Updates a routing control. You can only update the name of the routing control.",
    method: "PUT",
    path: "/routingcontrol",
    inputSchema: z.object({
      RoutingControlArn: arn.describe("ARN of the routing control."),
      RoutingControlName: resourceName.describe("The new name of the routing control."),
    }),
    invoke: (input, client) => client.updateRoutingControl(input),
  }),
  defineTool({
    name: "CreateSafetyRule",
    description:
      "Creates a safety rule in a control panel. A safety rule is either an assertion rule or a gating rule, adding safeguards around changing routing control states.",
    method: "POST",
    path: "/safetyrule",
    inputSchema: z
      .object({
        AssertionRule: newAssertionRule.optional(),
        ClientToken: clientToken,
        GatingRule: newGatingRule.optional(),
        Tags: tagMap.optional(),
      })
      .refine((value) => value.AssertionRule !== undefined || value.GatingRule !== undefined, {
        message: "Provide AssertionRule or GatingRule.",
      }),
    invoke: (input, client) => client.createSafetyRule(input),
  }),
  defineTool({
    name: "UpdateSafetyRule",
    description:
      "Update a safety rule (an assertion rule or gating rule). You can only update the name and the waiting period.",
    method: "PUT",
    path: "/safetyrule",
    inputSchema: z
      .object({
        AssertionRuleUpdate: assertionRuleUpdate.optional(),
        GatingRuleUpdate: gatingRuleUpdate.optional(),
      })
      .refine(
        (value) =>
          value.AssertionRuleUpdate !== undefined || value.GatingRuleUpdate !== undefined,
        { message: "Provide AssertionRuleUpdate or GatingRuleUpdate." }
      ),
    invoke: (input, client) => client.updateSafetyRule(input),
  }),
  defineTool({
    name: "DeleteCluster",
    description: "Delete a cluster.",
    method: "DELETE",
    path: "/cluster/{ClusterArn}",
    inputSchema: z.object({ ClusterArn: pathArn }),
    invoke: (input, client) => client.deleteCluster({ clusterArn: input.ClusterArn }),
  }),
  defineTool({
    name: "DescribeCluster",
    description:
      "Display the details about a cluster: name, endpoints, status and Amazon Resource Name (ARN).",
    method: "GET",
    path: "/cluster/{ClusterArn}",
    inputSchema: z.object({ ClusterArn: pathArn }),
    invoke: (input, client) => client.describeCluster({ clusterArn: input.ClusterArn }),
  }),
  defineTool({
    name: "DeleteControlPanel",
    description: "Deletes a control panel.",
    method: "DELETE",
    path: "/controlpanel/{ControlPanelArn}",
    inputSchema: z.object({ ControlPanelArn: pathArn }),
    invoke: (input, client) => client.deleteControlPanel({ controlPanelArn: input.ControlPanelArn }),
  }),
  defineTool({
    name: "DescribeControlPanel",
    description: "Displays details about a control panel.",
    method: "GET",
    path: "/controlpanel/{ControlPanelArn}",
    inputSchema: z.object({ ControlPanelArn: pathArn }),
    invoke: (input, client) =>
      client.describeControlPanel({ controlPanelArn: input.ControlPanelArn }),
  }),
  defineTool({
    name: "DeleteRoutingControl",
    description: "Deletes a routing control.",
    method: "DELETE",
    path: "/routingcontrol/{RoutingControlArn}",
    inputSchema: z.object({ RoutingControlArn: pathArn }),
    invoke: (input, client) =>
      client.deleteRoutingControl({ routingControlArn: input.RoutingControlArn }),
  }),
  defineTool({
    name: "DescribeRoutingControl",
    description:
      "Displays details about a routing control, a construct with two states: ON and OFF.",
    method: "GET",
    path: "/routingcontrol/{RoutingControlArn}",
    inputSchema: z.object({ RoutingControlArn: pathArn }),
    invoke: (input, client) =>
      client.describeRoutingControl({ routingControlArn: input.RoutingControlArn }),
  }),
  defineTool({
    name: "DeleteSafetyRule",
    description: "Deletes a safety rule.",
    method: "DELETE",
    path: "/safetyrule/{SafetyRuleArn}",
    inputSchema: z.object({ SafetyRuleArn: pathArn }),
    invoke: (input, client) => client.deleteSafetyRule({ safetyRuleArn: input.SafetyRuleArn }),
  }),
  defineTool({
    name: "DescribeSafetyRule",
    description: "Returns information about a safety rule.",
    method: "GET",
    path: "/safetyrule/{SafetyRuleArn}",
    inputSchema: z.object({ SafetyRuleArn: pathArn }),
    invoke: (input, client) => client.describeSafetyRule({ safetyRuleArn: input.SafetyRuleArn }),
  }),
  defineTool({
    name: "ListAssociatedRoute53HealthChecks",
    description:
      "Returns an array of all Amazon Route 53 health checks associated with a specific routing control.",
    method: "GET",
    path: "/routingcontrol/{RoutingControlArn}/associatedRoute53HealthChecks",
    inputSchema: z.object({
      RoutingControlArn: pathArn,
      MaxResults: maxResults,
      NextToken: nextToken,
    }),
    invoke: (input, client) =>
      client.listAssociatedRoute53HealthChecks(
        { routingControlArn: input.RoutingControlArn },
        { maxResults: input.MaxResults, nextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "ListControlPanels",
    description: "Returns an array of control panels in an account or in a cluster.",
    method: "GET",
    path: "/controlpanels",
    inputSchema: z.object({
      ClusterArn: arn.optional().describe("ARN of a cluster to filter control panels on."),
      MaxResults: maxResults,
      NextToken: nextToken,
    }),
    invoke: (input, client) =>
      client.listControlPanels({
        clusterArn: input.ClusterArn,
        maxResults: input.MaxResults,
        nextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "ListRoutingControls",
    description: "Returns an array of routing controls for a control panel.",
    method: "GET",
    path: "/controlpanel/{ControlPanelArn}/routingcontrols",
    inputSchema: z.object({
      ControlPanelArn: pathArn,
      MaxResults: maxResults,
      NextToken: nextToken,
    }),
    invoke: (input, client) =>
      client.listRoutingControls(
        { controlPanelArn: input.ControlPanelArn },
        { maxResults: input.MaxResults, nextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "ListSafetyRules",
    description:
      "List the safety rules (the assertion rules and gating rules) defined for the routing controls in a control panel.",
    method: "GET",
    path: "/controlpanel/{ControlPanelArn}/safetyrules",
    inputSchema: z.object({
      ControlPanelArn: pathArn,
      MaxResults: maxResults,
      NextToken: nextToken,
    }),
    invoke: (input, client) =>
      client.listSafetyRules(
        { controlPanelArn: input.ControlPanelArn },
        { maxResults: input.MaxResults, nextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for a resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: pathArn }),
    invoke: (input, client) => client.listTagsForResource({ resourceArn: input.ResourceArn }),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds a tag to a resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: pathArn, Tags: tagMap }),
    invoke: (input, client) =>
      client.tagResource({ resourceArn: input.ResourceArn }, { Tags: input.Tags }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag from a resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#TagKeys",
    inputSchema: z.object({
      ResourceArn: pathArn,
      TagKeys: z.array(z.string().min(1)).min(1).describe("Keys for the tags to be removed."),
    }),
    invoke: (input, client) =>
      client.untagResource({ resourceArn: input.ResourceArn }, { tagKeys: input.TagKeys }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: JsonObject,
  client?: RecoveryControlConfigClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    return Promise.reject(new Error(`Unknown MCP tool: ${name}`));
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
