/**
 * Semantic MCP server for Amazon VPC Lattice (2022-11-30).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. Path parameters, query parameters and the JSON request body are
 * distinguished per tool so callers send one flat, documented object.
 *
 * Handlers harden untrusted input before validation: prototype-polluting keys,
 * control characters, oversized payloads and deeply nested JSON are rejected
 * up front, and errors are redacted so credentials never leak to the caller.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  VpcLatticeClient,
  type EndpointSpec,
  type JsonObject,
  type OperationId,
} from "./client";
import { assertSafeJsonInput, safeCopy, toSafeError } from "./security";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VpcLatticeClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: VpcLatticeClient) => Promise<unknown>;
}

let sharedClient: VpcLatticeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): VpcLatticeClient {
  if (sharedClient === null) {
    sharedClient = new VpcLatticeClient();
  }
  return sharedClient;
}

function endpointFor(operationId: OperationId): EndpointSpec {
  const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  if (found === undefined) {
    throw new Error(`No OpenAPI endpoint registered for operation ${operationId}`);
  }
  return found;
}

/** Narrows an unknown value to a plain JSON object, dropping unsafe keys. */
function toJsonObject(value: unknown): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("MCP tool input must be a JSON object");
  }
  return safeCopy(value as Record<string, unknown>) as JsonObject;
}

/**
 * Splits validated input into path/query parameters and the request body:
 * keys listed in `bodyKeys` are grouped under `body`, everything else stays
 * top-level where the SDK routes it to a path placeholder or the query string.
 */
function callInput(input: JsonObject, bodyKeys: readonly string[]): JsonObject {
  const out: JsonObject = {};
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    if (bodyKeys.includes(key)) {
      body[key] = value;
    } else {
      out[key] = value;
    }
  }
  if (Object.keys(body).length > 0) {
    out.body = body;
  }
  return out;
}

interface ToolDefinition {
  readonly op: OperationId;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly bodyKeys?: readonly string[];
}

function defineTool(def: ToolDefinition): McpTool {
  const endpoint = endpointFor(def.op);
  return {
    name: def.op,
    description: def.description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: def.schema,
    handler: async (input: unknown, client?: VpcLatticeClient): Promise<unknown> => {
      try {
        assertSafeJsonInput(input);
        const parsed = def.schema.parse(input);
        const active = client ?? getSharedClient();
        return await active.call(def.op, callInput(toJsonObject(parsed), def.bodyKeys ?? []));
      } catch (error) {
        throw toSafeError(error);
      }
    },
  };
}

const serviceIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the service.");
const listenerIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the listener.");
const ruleIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the rule.");
const serviceNetworkIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the service network.");
const targetGroupIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the target group.");
const accessLogSubscriptionIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the access log subscription.");
const serviceNetworkServiceAssociationIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the service network and service association.");
const serviceNetworkVpcAssociationIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the service network and VPC association.");
const resourceIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ID or Amazon Resource Name (ARN) of the service network or service.");
const resourceArn = z
  .string()
  .min(1)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of the resource.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The maximum number of results to return.");
const nextToken = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("A pagination token for the next page of results.");
const clientToken = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("A unique, case-sensitive idempotency token.");
const tagMap = z
  .record(z.string().max(256))
  .optional()
  .describe("The tags for the resource, as key/value pairs.");
const authType = z.enum(["NONE", "AWS_IAM"]).describe("The type of IAM policy: NONE or AWS_IAM.");
const targetSchema = z
  .object({
    id: z.string().min(1).max(200).describe("The target ID, IP address or ARN."),
    port: z
      .number()
      .int()
      .min(1)
      .max(65535)
      .optional()
      .describe("The port on which the target is listening."),
  })
  .describe("Describes a target.");
const ruleAction = z
  .object({
    forward: z.record(z.unknown()).optional().describe("The forward action."),
    fixedResponse: z.record(z.unknown()).optional().describe("The fixed-response action."),
  })
  .describe("The rule action: exactly one of forward or fixed-response.");
const ruleMatch = z
  .object({
    httpMatch: z.record(z.unknown()).optional().describe("The HTTP match criteria."),
  })
  .describe("The rule match; must be an HttpMatch.");
const securityGroupIdsList = z
  .array(z.string().min(5).max(200))
  .min(0)
  .max(5)
  .describe("The IDs of the security groups.");

// Path/query/body key groups reused by the tool definitions below.
const SERVICE_PATH = ["serviceIdentifier"] as const;
const LISTENER_PATH = ["serviceIdentifier", "listenerIdentifier"] as const;
const RULE_PATH = ["serviceIdentifier", "listenerIdentifier", "ruleIdentifier"] as const;
const SERVICE_BODY = ["name", "authType", "certificateArn", "clientToken", "customDomainName", "tags"] as const;
const SERVICE_NETWORK_BODY = ["name", "authType", "clientToken", "tags"] as const;
const LISTENER_BODY = ["name", "protocol", "defaultAction", "clientToken", "port", "tags"] as const;
const RULE_BODY = ["name", "priority", "action", "match", "clientToken", "tags"] as const;
const RULE_UPDATE_BODY = ["rules"] as const;
const RULE_PATCH_BODY = ["action", "match", "priority"] as const;
const ALS_BODY = ["destinationArn", "resourceIdentifier", "clientToken", "tags"] as const;
const TG_BODY = ["name", "type", "clientToken", "config", "tags"] as const;
const SNSA_BODY = ["serviceIdentifier", "serviceNetworkIdentifier", "clientToken", "tags"] as const;
const SNVA_BODY = ["serviceNetworkIdentifier", "vpcIdentifier", "clientToken", "securityGroupIds", "tags"] as const;

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    op: "BatchUpdateRule",
    description: "Updates the listener rules in a batch, for example to swap rule priorities.",
    bodyKeys: RULE_UPDATE_BODY,
    schema: z.object({
      serviceIdentifier,
      listenerIdentifier,
      rules: z
        .array(
          z.object({
            ruleIdentifier,
            action: ruleAction.optional(),
            match: ruleMatch.optional(),
            priority: z.number().int().min(1).max(100).optional(),
          })
        )
        .min(1)
        .max(5)
        .describe("The rules for the specified listener."),
    }),
  }),
  defineTool({
    op: "CreateRule",
    description: "Creates a listener rule with a priority, one or more actions and one or more conditions.",
    bodyKeys: RULE_BODY,
    schema: z.object({
      serviceIdentifier,
      listenerIdentifier,
      name: z.string().min(3).max(63).describe("The name of the rule, unique within the listener."),
      priority: z.number().int().min(1).max(100).describe("The priority assigned to the rule."),
      action: ruleAction,
      match: ruleMatch,
      clientToken,
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListRules",
    description: "Lists the rules for the listener.",
    schema: z.object({ serviceIdentifier, listenerIdentifier, maxResults, nextToken }),
  }),
  defineTool({
    op: "CreateAccessLogSubscription",
    description: "Enables access logs to be sent to CloudWatch, Amazon S3 or Kinesis Data Firehose.",
    bodyKeys: ALS_BODY,
    schema: z.object({
      destinationArn: z
        .string()
        .min(20)
        .max(2048)
        .describe("The ARN of the log destination."),
      resourceIdentifier,
      clientToken,
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "CreateListener",
    description: "Creates a listener for a service.",
    bodyKeys: LISTENER_BODY,
    schema: z.object({
      serviceIdentifier,
      name: z.string().min(3).max(63).describe("The name of the listener, unique within the service."),
      protocol: z.enum(["HTTP", "HTTPS"]).describe("The listener protocol HTTP or HTTPS."),
      defaultAction: ruleAction,
      clientToken,
      port: z.number().int().min(1).max(65535).optional().describe("The listener port."),
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListListeners",
    description: "Lists the listeners for the specified service.",
    schema: z.object({ serviceIdentifier, maxResults, nextToken }),
  }),
  defineTool({
    op: "CreateService",
    description: "Creates a service, a software application running on instances, containers or serverless functions.",
    bodyKeys: SERVICE_BODY,
    schema: z.object({
      name: z.string().min(3).max(40).describe("The name of the service, unique within the account."),
      authType: authType.optional(),
      certificateArn: z.string().max(2048).optional().describe("The ARN of the certificate."),
      clientToken,
      customDomainName: z
        .string()
        .min(3)
        .max(255)
        .optional()
        .describe("The custom domain name of the service."),
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListServices",
    description: "Lists the services owned by the caller account or shared with the caller account.",
    schema: z.object({ maxResults, nextToken }),
  }),
  defineTool({
    op: "CreateServiceNetwork",
    description: "Creates a service network, a logical boundary for a collection of services.",
    bodyKeys: SERVICE_NETWORK_BODY,
    schema: z.object({
      name: z
        .string()
        .min(3)
        .max(63)
        .describe("The name of the service network, unique to the account."),
      authType: authType.optional(),
      clientToken,
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListServiceNetworks",
    description: "Lists the service networks owned by the caller account or shared with it.",
    schema: z.object({ maxResults, nextToken }),
  }),
  defineTool({
    op: "CreateServiceNetworkServiceAssociation",
    description: "Associates a service with a service network.",
    bodyKeys: SNSA_BODY,
    schema: z.object({
      serviceIdentifier,
      serviceNetworkIdentifier,
      clientToken,
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListServiceNetworkServiceAssociations",
    description: "Lists the associations between service networks and services.",
    schema: z.object({
      maxResults,
      nextToken,
      serviceIdentifier: serviceIdentifier.optional(),
      serviceNetworkIdentifier: serviceNetworkIdentifier.optional(),
    }),
  }),
  defineTool({
    op: "CreateServiceNetworkVpcAssociation",
    description: "Associates a VPC with a service network.",
    bodyKeys: SNVA_BODY,
    schema: z.object({
      serviceNetworkIdentifier,
      vpcIdentifier: z
        .string()
        .min(5)
        .max(50)
        .describe("The ID of the VPC, for example vpc-0123456789abcdef0."),
      clientToken,
      securityGroupIds: securityGroupIdsList.optional(),
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListServiceNetworkVpcAssociations",
    description: "Lists the service network and VPC associations.",
    schema: z.object({
      maxResults,
      nextToken,
      serviceNetworkIdentifier: serviceNetworkIdentifier.optional(),
      vpcIdentifier: z.string().min(5).max(50).optional().describe("The ID of the VPC."),
    }),
  }),
  defineTool({
    op: "CreateTargetGroup",
    description: "Creates a target group, a collection of targets that run your application.",
    bodyKeys: TG_BODY,
    schema: z.object({
      name: z.string().min(3).max(128).describe("The name of the target group, unique in the account."),
      type: z.enum(["IP", "LAMBDA", "INSTANCE", "ALB"]).describe("The type of target group."),
      clientToken,
      config: z
        .record(z.unknown())
        .optional()
        .describe("The target group configuration: port, protocol, vpcIdentifier, healthCheck and more."),
      tags: tagMap,
    }),
  }),
  defineTool({
    op: "ListTargetGroups",
    description: "Lists your target groups, optionally filtered by type or VPC.",
    schema: z.object({
      maxResults,
      nextToken,
      targetGroupType: z.enum(["IP", "LAMBDA", "INSTANCE", "ALB"]).optional(),
      vpcIdentifier: z.string().min(5).max(50).optional().describe("The ID of the VPC."),
    }),
  }),
  defineTool({
    op: "DeleteAccessLogSubscription",
    description: "Deletes the specified access log subscription.",
    schema: z.object({ accessLogSubscriptionIdentifier }),
  }),
  defineTool({
    op: "GetAccessLogSubscription",
    description: "Retrieves information about the specified access log subscription.",
    schema: z.object({ accessLogSubscriptionIdentifier }),
  }),
  defineTool({
    op: "UpdateAccessLogSubscription",
    description: "Updates the specified access log subscription.",
    bodyKeys: ["destinationArn"],
    schema: z.object({
      accessLogSubscriptionIdentifier,
      destinationArn: z.string().min(20).max(2048).describe("The ARN of the access log destination."),
    }),
  }),
  defineTool({
    op: "DeleteAuthPolicy",
    description: "Deletes the specified auth policy for a service or service network.",
    schema: z.object({ resourceIdentifier }),
  }),
  defineTool({
    op: "GetAuthPolicy",
    description: "Retrieves information about the auth policy for a service or service network.",
    schema: z.object({ resourceIdentifier }),
  }),
  defineTool({
    op: "PutAuthPolicy",
    description: "Creates or updates the auth policy; the JSON policy must not contain newlines.",
    bodyKeys: ["policy"],
    schema: z.object({
      resourceIdentifier,
      policy: z.string().max(10000).describe("The auth policy JSON document."),
    }),
  }),
  defineTool({
    op: "DeleteListener",
    description: "Deletes the specified listener.",
    schema: z.object({ serviceIdentifier, listenerIdentifier }),
  }),
  defineTool({
    op: "GetListener",
    description: "Retrieves information about the specified listener for the specified service.",
    schema: z.object({ serviceIdentifier, listenerIdentifier }),
  }),
  defineTool({
    op: "UpdateListener",
    description: "Updates the default action of the specified listener.",
    bodyKeys: ["defaultAction"],
    schema: z.object({ serviceIdentifier, listenerIdentifier, defaultAction: ruleAction }),
  }),
  defineTool({
    op: "DeleteResourcePolicy",
    description: "Deletes the specified resource policy.",
    schema: z.object({ resourceArn }),
  }),
  defineTool({
    op: "GetResourcePolicy",
    description: "Retrieves information about the resource policy of a service or service network.",
    schema: z.object({ resourceArn }),
  }),
  defineTool({
    op: "PutResourcePolicy",
    description: "Attaches a resource-based permission policy to a service or service network.",
    bodyKeys: ["policy"],
    schema: z.object({
      resourceArn,
      policy: z.string().min(1).max(10000).describe("An IAM policy JSON document."),
    }),
  }),
  defineTool({
    op: "DeleteRule",
    description: "Deletes a listener rule; the default rule cannot be deleted.",
    schema: z.object({ serviceIdentifier, listenerIdentifier, ruleIdentifier }),
  }),
  defineTool({
    op: "GetRule",
    description: "Retrieves information about a listener rule, including the default rule.",
    schema: z.object({ serviceIdentifier, listenerIdentifier, ruleIdentifier }),
  }),
  defineTool({
    op: "UpdateRule",
    description: "Updates a rule for the listener; default rules must use UpdateListener.",
    bodyKeys: RULE_PATCH_BODY,
    schema: z.object({
      serviceIdentifier,
      listenerIdentifier,
      ruleIdentifier,
      action: ruleAction.optional(),
      match: ruleMatch.optional(),
      priority: z.number().int().min(1).max(100).optional(),
    }),
  }),
  defineTool({
    op: "DeleteService",
    description: "Deletes a service and all related listeners, rules and policies.",
    schema: z.object({ serviceIdentifier }),
  }),
  defineTool({
    op: "GetService",
    description: "Retrieves information about the specified service.",
    schema: z.object({ serviceIdentifier }),
  }),
  defineTool({
    op: "UpdateService",
    description: "Updates the auth type or certificate of the specified service.",
    bodyKeys: ["authType", "certificateArn"],
    schema: z.object({
      serviceIdentifier,
      authType: authType.optional(),
      certificateArn: z.string().max(2048).optional().describe("The ARN of the certificate."),
    }),
  }),
  defineTool({
    op: "DeleteServiceNetwork",
    description: "Deletes a service network that has no service or VPC associations.",
    schema: z.object({ serviceNetworkIdentifier }),
  }),
  defineTool({
    op: "GetServiceNetwork",
    description: "Retrieves information about the specified service network.",
    schema: z.object({ serviceNetworkIdentifier }),
  }),
  defineTool({
    op: "UpdateServiceNetwork",
    description: "Updates the auth type of the specified service network.",
    bodyKeys: ["authType"],
    schema: z.object({ serviceNetworkIdentifier, authType }),
  }),
  defineTool({
    op: "DeleteServiceNetworkServiceAssociation",
    description: "Deletes the association between a service and a service network.",
    schema: z.object({ serviceNetworkServiceAssociationIdentifier }),
  }),
  defineTool({
    op: "GetServiceNetworkServiceAssociation",
    description: "Retrieves information about a service network and service association.",
    schema: z.object({ serviceNetworkServiceAssociationIdentifier }),
  }),
  defineTool({
    op: "DeleteServiceNetworkVpcAssociation",
    description: "Disassociates the VPC from the service network.",
    schema: z.object({ serviceNetworkVpcAssociationIdentifier }),
  }),
  defineTool({
    op: "GetServiceNetworkVpcAssociation",
    description: "Retrieves information about a service network and VPC association.",
    schema: z.object({ serviceNetworkVpcAssociationIdentifier }),
  }),
  defineTool({
    op: "UpdateServiceNetworkVpcAssociation",
    description: "Updates the security groups of the service network and VPC association.",
    bodyKeys: ["securityGroupIds"],
    schema: z.object({
      serviceNetworkVpcAssociationIdentifier,
      securityGroupIds: securityGroupIdsList.min(1).describe("The IDs of the security groups."),
    }),
  }),
  defineTool({
    op: "DeleteTargetGroup",
    description: "Deletes a target group that is not used in a listener rule.",
    schema: z.object({ targetGroupIdentifier }),
  }),
  defineTool({
    op: "GetTargetGroup",
    description: "Retrieves information about the specified target group.",
    schema: z.object({ targetGroupIdentifier }),
  }),
  defineTool({
    op: "UpdateTargetGroup",
    description: "Updates the health check configuration of the specified target group.",
    bodyKeys: ["healthCheck"],
    schema: z.object({
      targetGroupIdentifier,
      healthCheck: z
        .record(z.unknown())
        .describe("The health check configuration: enabled, path, port, protocol and thresholds."),
    }),
  }),
  defineTool({
    op: "DeregisterTargets",
    description: "Deregisters the specified targets from the target group.",
    bodyKeys: ["targets"],
    schema: z.object({
      targetGroupIdentifier,
      targets: z.array(targetSchema).min(1).max(100).describe("The targets to deregister."),
    }),
  }),
  defineTool({
    op: "ListAccessLogSubscriptions",
    description: "Lists all access log subscriptions for the specified service network or service.",
    schema: z.object({ resourceIdentifier, maxResults, nextToken }),
  }),
  defineTool({
    op: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    schema: z.object({ resourceArn }),
  }),
  defineTool({
    op: "TagResource",
    description: "Adds the specified tags to the specified resource.",
    bodyKeys: ["tags"],
    schema: z.object({
      resourceArn,
      tags: z.record(z.string().max(256)).describe("The tags for the resource."),
    }),
  }),
  defineTool({
    op: "ListTargets",
    description: "Lists the targets for the target group, optionally filtered by target.",
    bodyKeys: ["targets"],
    schema: z.object({
      targetGroupIdentifier,
      maxResults,
      nextToken,
      targets: z
        .array(targetSchema)
        .min(0)
        .max(20)
        .optional()
        .describe("The targets to list."),
    }),
  }),
  defineTool({
    op: "RegisterTargets",
    description: "Registers the targets with the target group.",
    bodyKeys: ["targets"],
    schema: z.object({
      targetGroupIdentifier,
      targets: z.array(targetSchema).min(1).max(100).describe("The targets to register."),
    }),
  }),
  defineTool({
    op: "UntagResource",
    description: "Removes the specified tags from the specified resource.",
    schema: z.object({
      resourceArn,
      tagKeys: z.array(z.string().min(1).max(128)).min(0).max(200).describe("The tag keys to remove."),
    }),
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
  client?: VpcLatticeClient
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
