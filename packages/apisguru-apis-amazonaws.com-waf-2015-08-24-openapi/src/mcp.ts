/**
 * Semantic MCP server for the AWS WAF Classic API (2015-08-24).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  WafClient,
  endpointFor,
  type JsonObject,
  type OperationName,
  type WafAction,
} from "./client";

const changeToken = z
  .string()
  .min(1)
  .max(128)
  .describe("Change token from GetChangeToken; guarantees your request does not conflict with others.");

const resourceName = z
  .string()
  .min(1)
  .max(128)
  .describe("Friendly name for the AWS WAF resource; cannot be changed after creation.");

const metricName = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9]+$/)
  .describe("CloudWatch metric name: alphanumeric only, not 'All' or 'Default_Action'.");

const resourceArn = z
  .string()
  .min(1)
  .regex(/^arn:[^:]+:[^:]+:[^:]*:[^:]*:.+$/)
  .describe("ARN of the AWS resource, e.g. arn:aws:waf::123456789012:webacl/abc.");

const limit = z
  .number()
  .int()
  .min(0)
  .max(100)
  .optional()
  .describe("Maximum number of objects to return (pagination page size).");

const nextMarker = z
  .string()
  .optional()
  .describe("Opaque marker from a previous truncated response; omit for the first page.");

const updates = z
  .array(z.record(z.string(), z.unknown()))
  .describe("Array of insert/delete update objects for the target entity.");

const tags = z
  .array(z.object({ Key: z.string().min(1).max(128), Value: z.string().min(0).max(256) }))
  .describe("Tag key/value pairs to associate with the resource.");

const tagKeys = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("Tag keys to remove from the resource.");

const wafAction = z
  .object({ Type: z.enum(["ALLOW", "BLOCK", "COUNT"]).describe("Action applied to matching requests.") })
  .describe("Default action for requests that match no rule.");

const timeWindow = z
  .object({
    StartTime: z.number().int().describe("Inclusive epoch seconds at which the window starts."),
    EndTime: z.number().int().describe("Exclusive epoch seconds at which the window ends."),
  })
  .describe("Time range sampled; must lie in the previous three hours.");

const idSchema = (name: string, label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(128)
    .describe(`${label} (${name}); unique identifier returned when the object was created.`);

const ByteMatchSetId = idSchema("ByteMatchSetId", "Byte match set");
const GeoMatchSetId = idSchema("GeoMatchSetId", "Geo match set");
const IPSetId = idSchema("IPSetId", "IP set");
const RegexMatchSetId = idSchema("RegexMatchSetId", "Regex match set");
const RegexPatternSetId = idSchema("RegexPatternSetId", "Regex pattern set");
const RuleId = idSchema("RuleId", "Rule");
const RuleGroupId = idSchema("RuleGroupId", "Rule group");
const SizeConstraintSetId = idSchema("SizeConstraintSetId", "Size constraint set");
const SqlInjectionMatchSetId = idSchema("SqlInjectionMatchSetId", "SQL injection match set");
const WebACLId = idSchema("WebACLId", "Web ACL");
const XssMatchSetId = idSchema("XssMatchSetId", "XSS match set");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: WafClient) => Promise<unknown>;
}

let sharedClient: WafClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WafClient {
  if (sharedClient === null) {
    sharedClient = new WafClient();
  }
  return sharedClient;
}

function defineTool(
  operation: OperationName,
  description: string,
  inputSchema: z.ZodTypeAny
): McpTool {
  const endpoint = endpointFor(operation);
  return {
    name: operation,
    description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: WafClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      return (client ?? getSharedClient()).invoke(operation, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool(
    "CreateByteMatchSet",
    "Create a ByteMatchSet that inspects a part of a web request for a byte pattern.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateGeoMatchSet",
    "Create a GeoMatchSet that allows or blocks requests by country of origin.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateIPSet",
    "Create an IPSet that allows or blocks requests by originating IP address.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateRateBasedRule",
    "Create a rate based rule that counts or blocks requests exceeding a five-minute rate limit.",
    z.object({
      Name: resourceName,
      MetricName: metricName,
      RateKey: z.literal("IP").describe("Field used for rate monitoring; only IP is valid."),
      RateLimit: z
        .number()
        .int()
        .min(100)
        .max(2_000_000_000)
        .describe("Maximum requests from one key allowed in a five-minute period."),
      ChangeToken: changeToken,
      Tags: tags.optional(),
    })
  ),
  defineTool(
    "CreateRegexMatchSet",
    "Create a RegexMatchSet that matches requests against RegexPatternSet patterns.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateRegexPatternSet",
    "Create a RegexPatternSet holding regular expressions used by RegexMatchSets.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateRule",
    "Create a Rule grouping predicates that identify requests to allow, block or count.",
    z.object({ Name: resourceName, MetricName: metricName, ChangeToken: changeToken, Tags: tags.optional() })
  ),
  defineTool(
    "CreateRuleGroup",
    "Create a RuleGroup collecting predefined rules for reuse across web ACLs.",
    z.object({ Name: resourceName, MetricName: metricName, ChangeToken: changeToken, Tags: tags.optional() })
  ),
  defineTool(
    "CreateSizeConstraintSet",
    "Create a SizeConstraintSet that inspects the length of a part of a web request.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateSqlInjectionMatchSet",
    "Create a SqlInjectionMatchSet that detects SQL code in web requests.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "CreateWebACL",
    "Create a WebACL holding the rules that filter CloudFront requests with a default action.",
    z.object({
      Name: resourceName,
      MetricName: metricName,
      DefaultAction: wafAction,
      ChangeToken: changeToken,
      Tags: tags.optional(),
    })
  ),
  defineTool(
    "CreateWebACLMigrationStack",
    "Create a CloudFormation WAFV2 template for a Classic web ACL in an S3 bucket.",
    z.object({
      WebACLId,
      S3BucketName: z.string().min(3).max(63).describe("S3 bucket receiving the generated template."),
      IgnoreUnsupportedType: z
        .boolean()
        .describe("Whether to migrate only supported objects instead of failing."),
    })
  ),
  defineTool(
    "CreateXssMatchSet",
    "Create an XssMatchSet that detects cross-site scripting attacks in web requests.",
    z.object({ Name: resourceName, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteByteMatchSet",
    "Permanently delete a ByteMatchSet that is no longer referenced.",
    z.object({ ByteMatchSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteGeoMatchSet",
    "Permanently delete a GeoMatchSet that is no longer referenced.",
    z.object({ GeoMatchSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteIPSet",
    "Permanently delete an IPSet that is no longer referenced.",
    z.object({ IPSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteLoggingConfiguration",
    "Delete the logging configuration attached to the specified web ACL.",
    z.object({ ResourceArn: resourceArn })
  ),
  defineTool(
    "DeletePermissionPolicy",
    "Delete the IAM policy attached to the specified rule group.",
    z.object({ ResourceArn: resourceArn })
  ),
  defineTool(
    "DeleteRateBasedRule",
    "Permanently delete a rate based rule that is no longer referenced.",
    z.object({ RuleId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteRegexMatchSet",
    "Permanently delete a RegexMatchSet that is no longer referenced.",
    z.object({ RegexMatchSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteRegexPatternSet",
    "Permanently delete an empty, unreferenced RegexPatternSet.",
    z.object({ RegexPatternSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteRule",
    "Permanently delete a Rule that is no longer referenced.",
    z.object({ RuleId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteRuleGroup",
    "Permanently delete a RuleGroup that is no longer referenced.",
    z.object({ RuleGroupId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteSizeConstraintSet",
    "Permanently delete a SizeConstraintSet that is no longer referenced.",
    z.object({ SizeConstraintSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteSqlInjectionMatchSet",
    "Permanently delete a SqlInjectionMatchSet that is no longer referenced.",
    z.object({ SqlInjectionMatchSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteWebACL",
    "Permanently delete a WebACL that contains no rules.",
    z.object({ WebACLId, ChangeToken: changeToken })
  ),
  defineTool(
    "DeleteXssMatchSet",
    "Permanently delete an XssMatchSet that is no longer referenced.",
    z.object({ XssMatchSetId, ChangeToken: changeToken })
  ),
  defineTool(
    "GetByteMatchSet",
    "Return the ByteMatchSet identified by ByteMatchSetId.",
    z.object({ ByteMatchSetId })
  ),
  defineTool(
    "GetChangeToken",
    "Return a change token to include in create, update and delete requests.",
    z.object({})
  ),
  defineTool(
    "GetChangeTokenStatus",
    "Return the propagation status of a change token: PROVISIONED, PENDING or INSYNC.",
    z.object({ ChangeToken: changeToken })
  ),
  defineTool(
    "GetGeoMatchSet",
    "Return the GeoMatchSet identified by GeoMatchSetId.",
    z.object({ GeoMatchSetId })
  ),
  defineTool("GetIPSet", "Return the IPSet identified by IPSetId.", z.object({ IPSetId })),
  defineTool(
    "GetLoggingConfiguration",
    "Return the logging configuration for the specified web ACL.",
    z.object({ ResourceArn: resourceArn })
  ),
  defineTool(
    "GetPermissionPolicy",
    "Return the IAM policy attached to the specified rule group.",
    z.object({ ResourceArn: resourceArn })
  ),
  defineTool("GetRateBasedRule", "Return the rate based rule identified by RuleId.", z.object({ RuleId })),
  defineTool(
    "GetRateBasedRuleManagedKeys",
    "Return the IP addresses currently blocked by a rate based rule (max 10,000).",
    z.object({ RuleId, NextMarker: nextMarker })
  ),
  defineTool(
    "GetRegexMatchSet",
    "Return the RegexMatchSet identified by RegexMatchSetId.",
    z.object({ RegexMatchSetId })
  ),
  defineTool(
    "GetRegexPatternSet",
    "Return the RegexPatternSet identified by RegexPatternSetId.",
    z.object({ RegexPatternSetId })
  ),
  defineTool("GetRule", "Return the Rule identified by RuleId.", z.object({ RuleId })),
  defineTool("GetRuleGroup", "Return the RuleGroup identified by RuleGroupId.", z.object({ RuleGroupId })),
  defineTool(
    "GetSampledRequests",
    "Return a sample of requests received by a resource during a time window.",
    z.object({
      WebAclId: WebACLId,
      RuleId,
      TimeWindow: timeWindow,
      MaxItems: z
        .number()
        .int()
        .min(1)
        .max(500)
        .describe("Maximum number of sampled requests to return (1-500)."),
    })
  ),
  defineTool(
    "GetSizeConstraintSet",
    "Return the SizeConstraintSet identified by SizeConstraintSetId.",
    z.object({ SizeConstraintSetId })
  ),
  defineTool(
    "GetSqlInjectionMatchSet",
    "Return the SqlInjectionMatchSet identified by SqlInjectionMatchSetId.",
    z.object({ SqlInjectionMatchSetId })
  ),
  defineTool("GetWebACL", "Return the WebACL identified by WebACLId.", z.object({ WebACLId })),
  defineTool(
    "GetXssMatchSet",
    "Return the XssMatchSet identified by XssMatchSetId.",
    z.object({ XssMatchSetId })
  ),
  defineTool(
    "ListActivatedRulesInRuleGroup",
    "Return the ActivatedRule objects in a rule group, optionally paginated.",
    z.object({ RuleGroupId: RuleGroupId.optional(), NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListByteMatchSets",
    "Return ByteMatchSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListGeoMatchSets",
    "Return GeoMatchSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListIPSets",
    "Return IPSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListLoggingConfigurations",
    "Return LoggingConfiguration objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListRateBasedRules",
    "Return RuleSummary objects for rate based rules, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListRegexMatchSets",
    "Return RegexMatchSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListRegexPatternSets",
    "Return RegexPatternSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListRuleGroups",
    "Return RuleGroupSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListRules",
    "Return RuleSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListSizeConstraintSets",
    "Return SizeConstraintSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListSqlInjectionMatchSets",
    "Return SqlInjectionMatchSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListSubscribedRuleGroups",
    "Return the marketplace rule groups you are subscribed to, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListTagsForResource",
    "Return the tags associated with the specified AWS resource.",
    z.object({ ResourceArn: resourceArn, NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListWebACLs",
    "Return WebACLSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "ListXssMatchSets",
    "Return XssMatchSetSummary objects, optionally paginated.",
    z.object({ NextMarker: nextMarker, Limit: limit })
  ),
  defineTool(
    "PutLoggingConfiguration",
    "Associate a Kinesis Data Firehose logging configuration with a web ACL.",
    z.object({
      LoggingConfiguration: z
        .object({
          ResourceArn: resourceArn,
          LogDestinationConfigs: z.array(resourceArn).min(1).max(1),
          RedactedFields: z.array(z.record(z.string(), z.unknown())).optional(),
        })
        .describe("Logging configuration to attach."),
    })
  ),
  defineTool(
    "PutPermissionPolicy",
    "Attach an IAM policy to a rule group so it can be shared across accounts.",
    z.object({
      ResourceArn: resourceArn,
      Policy: z.string().min(1).describe("IAM policy document in JSON."),
    })
  ),
  defineTool(
    "TagResource",
    "Associate tags with the specified AWS WAF resource.",
    z.object({ ResourceArn: resourceArn, Tags: tags })
  ),
  defineTool(
    "UntagResource",
    "Remove tags from the specified AWS WAF resource.",
    z.object({ ResourceArn: resourceArn, TagKeys: tagKeys })
  ),
  defineTool(
    "UpdateByteMatchSet",
    "Insert or delete ByteMatchTuple objects in a ByteMatchSet.",
    z.object({ ByteMatchSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateGeoMatchSet",
    "Insert or delete GeoMatchConstraint objects in a GeoMatchSet.",
    z.object({ GeoMatchSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateIPSet",
    "Insert or delete IPSetDescriptor objects in an IPSet.",
    z.object({ IPSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateRateBasedRule",
    "Insert or delete predicates in a rate based rule and set its RateLimit.",
    z.object({
      RuleId,
      ChangeToken: changeToken,
      Updates: updates,
      RateLimit: z
        .number()
        .int()
        .min(100)
        .max(2_000_000_000)
        .describe("Maximum requests from one key allowed in a five-minute period."),
    })
  ),
  defineTool(
    "UpdateRegexMatchSet",
    "Insert or delete RegexMatchTuple objects in a RegexMatchSet.",
    z.object({ RegexMatchSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateRegexPatternSet",
    "Insert or delete RegexPatternString objects in a RegexPatternSet.",
    z.object({ RegexPatternSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateRule",
    "Insert or delete Predicate objects in a Rule.",
    z.object({ RuleId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateRuleGroup",
    "Insert or delete ActivatedRule objects in a RuleGroup.",
    z.object({ RuleGroupId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateSizeConstraintSet",
    "Insert or delete SizeConstraint objects in a SizeConstraintSet.",
    z.object({ SizeConstraintSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateSqlInjectionMatchSet",
    "Insert or delete SqlInjectionMatchTuple objects in a SqlInjectionMatchSet.",
    z.object({ SqlInjectionMatchSetId, ChangeToken: changeToken, Updates: updates })
  ),
  defineTool(
    "UpdateWebACL",
    "Insert or delete ActivatedRule objects in a WebACL and set its default action.",
    z.object({
      WebACLId,
      ChangeToken: changeToken,
      Updates: updates.optional(),
      DefaultAction: wafAction.optional(),
    })
  ),
  defineTool(
    "UpdateXssMatchSet",
    "Insert or delete XssMatchTuple objects in an XssMatchSet.",
    z.object({ XssMatchSetId, ChangeToken: changeToken, Updates: updates })
  ),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: WafClient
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

/** Default action type re-exported for tool consumers. */
export type WafDefaultAction = WafAction;
