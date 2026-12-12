/**
 * Shared value, parameter and request types of the AWS Route 53 Recovery
 * Readiness SDK.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Collection of tags associated with a resource. */
export type Tags = Readonly<Record<string, string>>;

/** The readiness status of a resource, check, or rule. */
export type Readiness = "READY" | "NOT_READY" | "UNKNOWN" | "NOT_AUTHORIZED";

/** The Network Load Balancer resource that a DNS target resource points to. */
export interface NLBResource {
  readonly Arn?: string;
}

/** The Route 53 resource that a DNS target resource record points to. */
export interface R53ResourceRecord {
  readonly DomainName?: string;
  readonly RecordSetId?: string;
}

/** The target resource that the Route 53 record points to. */
export interface TargetResource {
  readonly NLBResource?: NLBResource;
  readonly R53Resource?: R53ResourceRecord;
}

/** A component for DNS/routing control readiness checks and architecture checks. */
export interface DNSTargetResource {
  readonly DomainName?: string;
  readonly HostedZoneArn?: string;
  readonly RecordSetId?: string;
  readonly RecordType?: string;
  readonly TargetResource?: TargetResource;
}

/** The resource element of a resource set. */
export interface Resource {
  readonly ComponentId?: string;
  readonly DnsTargetResource?: DNSTargetResource;
  readonly ReadinessScopes?: readonly string[];
  readonly ResourceArn?: string;
}

/** Information about a cell. */
export interface Cell {
  readonly CellArn?: string;
  readonly CellName?: string;
  readonly Cells?: readonly string[];
  readonly ParentReadinessScopes?: readonly string[];
  readonly Tags?: Tags;
}

/** A readiness check. */
export interface ReadinessCheck {
  readonly ReadinessCheckArn?: string;
  readonly ReadinessCheckName?: string;
  readonly ResourceSet?: string;
  readonly Tags?: Tags;
}

/** A representation of the application, typically containing multiple cells. */
export interface RecoveryGroup {
  readonly Cells?: readonly string[];
  readonly RecoveryGroupArn?: string;
  readonly RecoveryGroupName?: string;
  readonly Tags?: Tags;
}

/** A collection of resources of the same type. */
export interface ResourceSet {
  readonly ResourceSetArn?: string;
  readonly ResourceSetName?: string;
  readonly ResourceSetType?: string;
  readonly Resources?: readonly Resource[];
  readonly Tags?: Tags;
}

/** Information relating to readiness check status. */
export interface Message {
  readonly MessageText?: string;
}

/** Summary of a readiness check status inside a recovery group or cell. */
export interface ReadinessCheckSummary {
  readonly Readiness?: Readiness;
  readonly ReadinessCheckName?: string;
}

/** The result of a successful Resource request, with status for an individual resource. */
export interface ResourceResult {
  readonly ComponentId?: string;
  readonly LastCheckedTimestamp?: string;
  readonly Readiness?: Readiness;
  readonly ResourceArn?: string;
}

/** The result of a successful Rule request, with status for an individual rule. */
export interface RuleResult {
  readonly LastCheckedTimestamp?: string;
  readonly Messages?: readonly Message[];
  readonly Readiness?: Readiness;
  readonly RuleId?: string;
}

/** Readiness rule information, including the resource type, rule ID, and rule description. */
export interface ListRulesOutput {
  readonly ResourceType?: string;
  readonly RuleDescription?: string;
  readonly RuleId?: string;
}

/** Recommendations that are provided to make an application more recovery resilient. */
export interface Recommendation {
  readonly RecommendationText?: string;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
