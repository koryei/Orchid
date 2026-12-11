import { z } from "zod";
import {
  ApiError,
  CloudDnsClient,
  type ClientOptions,
  type JsonObject,
  type QueryMap,
  type QueryValue,
  type RequestOptions,
} from "./client";
import { assertSafeInput, isRecord, sanitizeJson } from "./security";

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

/** Semantic MCP server exposing every operation of the Cloud DNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dns-v2-openapi";
const SERVER_VERSION = "v2";

function toQuery(value: unknown): QueryMap | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    }
  }
  return out;
}

function pathString(value: unknown): string {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  throw new Error("Missing required path parameter");
}

function callOptions(input: JsonObject): RequestOptions {
  const options: RequestOptions = {};
  const query = toQuery(input.query);
  if (query) {
    options.query = query;
  }
  if (isRecord(input.body)) {
    options.body = input.body;
  }
  return options;
}

/** Common Google API query parameters accepted by every operation. */
const commonQuery = {
  alt: z.enum(["json", "media", "proto"]).optional(),
  fields: z.string().max(4096).optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  callback: z.string().max(4096).optional(),
  access_token: z.string().max(4096).optional(),
  oauth_token: z.string().max(4096).optional(),
  key: z.string().max(4096).optional(),
  uploadType: z.string().max(64).optional(),
  upload_protocol: z.string().max(64).optional(),
  "$.xgafv": z.enum(["1", "2"]).optional(),
};

const query = (extra: z.ZodRawShape = {}): z.ZodOptional<z.ZodObject<z.ZodRawShape>> =>
  z.object({ ...commonQuery, ...extra }).strict().optional();

const clientOperationId = { clientOperationId: z.string().max(255).optional() };
const pageQuery = {
  maxResults: z.number().int().nonnegative().optional(),
  pageToken: z.string().max(4096).optional(),
};

const projectParam = z.string().min(1).max(255).describe("Google Cloud project id or number");
const locationParam = z.string().min(1).max(255).describe("Resource location, e.g. global");
const zoneParam = z.string().min(1).max(255).describe("Managed zone name or id");
const policyParam = z.string().min(1).max(255).describe("Policy name");
const responsePolicyParam = z.string().min(1).max(255).describe("Response policy name");
const responsePolicyRuleParam = z.string().min(1).max(255).describe("Response policy rule name");
const resourceParam = z
  .string()
  .min(1)
  .max(2048)
  .describe("Resource name, e.g. projects/p/locations/global/managedZones/z");

const managedZoneBody = z
  .object({
    name: z.string().max(255).optional(),
    dnsName: z.string().max(255).optional(),
    description: z.string().max(1024).optional(),
    visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
    labels: z.record(z.string().max(1024)).optional(),
    dnssecConfig: z
      .object({
        state: z.enum(["OFF", "ON", "TRANSFER"]).optional(),
        nonExistence: z.enum(["NSEC", "NSEC3"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const changeBody = z
  .object({
    additions: z.array(z.record(z.unknown())).max(512).optional(),
    deletions: z.array(z.record(z.unknown())).max(512).optional(),
  })
  .strict();

const rrsetBody = z
  .object({
    name: z.string().max(2048).optional(),
    type: z.string().max(64).optional(),
    ttl: z.number().int().nonnegative().optional(),
    rrdatas: z.array(z.string().max(4096)).max(512).optional(),
  })
  .strict();

const policyBody = z
  .object({
    name: z.string().max(255).optional(),
    description: z.string().max(1024).optional(),
    enableLogging: z.boolean().optional(),
    enableInboundForwarding: z.boolean().optional(),
    networks: z.array(z.record(z.unknown())).max(512).optional(),
  })
  .strict();

const responsePolicyBody = z
  .object({
    responsePolicyName: z.string().max(255).optional(),
    description: z.string().max(1024).optional(),
    labels: z.record(z.string().max(1024)).optional(),
    networks: z.array(z.record(z.unknown())).max(512).optional(),
  })
  .strict();

const responsePolicyRuleBody = z
  .object({
    ruleName: z.string().max(255).optional(),
    dnsName: z.string().max(255).optional(),
    behavior: z.enum(["BEHAVIOR_UNSPECIFIED", "BYPASS_RESPONSE_POLICY"]).optional(),
    localData: z.record(z.unknown()).optional(),
  })
  .strict();

const iamPolicyBody = z
  .object({
    policy: z.record(z.unknown()).optional(),
    updateMask: z.string().max(1024).optional(),
  })
  .strict();

const getIamPolicyBody = z
  .object({
    options: z
      .object({ requestedPolicyVersion: z.number().int().optional() })
      .strict()
      .optional(),
  })
  .strict();

const testIamPermissionsBody = z
  .object({ permissions: z.array(z.string().max(255)).max(512).optional() })
  .strict();

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly run: (client: CloudDnsClient, input: JsonObject) => Promise<unknown>;
}

const P = "/dns/v2/projects/{project}/locations/{location}";
const MZ = `${P}/managedZones`;
const MZ1 = `${MZ}/{managedZone}`;
const RP1 = `${P}/responsePolicies/{responsePolicy}`;

/** Every MCP tool specification, one per OpenAPI operation. */
const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "dns_projects_get",
    description: "Fetches the representation of an existing Project.",
    method: "GET",
    path: P,
    operationId: "dns.projects.get",
    schema: z
      .object({ project: projectParam, location: locationParam, query: query(clientOperationId) })
      .strict(),
    run: (client, input) =>
      client.getProject(pathString(input.project), pathString(input.location), callOptions(input)),
  },
  {
    name: "dns_managed_zones_list",
    description: "Enumerates ManagedZones that have been created but not yet deleted.",
    method: "GET",
    path: MZ,
    operationId: "dns.managedZones.list",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        query: query({ ...pageQuery, dnsName: z.string().max(255).optional() }),
      })
      .strict(),
    run: (client, input) =>
      client.listManagedZones(pathString(input.project), pathString(input.location), callOptions(input)),
  },
  {
    name: "dns_managed_zones_create",
    description: "Creates a new ManagedZone.",
    method: "POST",
    path: MZ,
    operationId: "dns.managedZones.create",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        query: query(clientOperationId),
        body: managedZoneBody,
      })
      .strict(),
    run: (client, input) =>
      client.createManagedZone(
        pathString(input.project),
        pathString(input.location),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zones_delete",
    description: "Deletes a previously created ManagedZone.",
    method: "DELETE",
    path: MZ1,
    operationId: "dns.managedZones.delete",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.deleteManagedZone(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zones_get",
    description: "Fetches the representation of an existing ManagedZone.",
    method: "GET",
    path: MZ1,
    operationId: "dns.managedZones.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getManagedZone(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zones_patch",
    description: "Applies a partial update to an existing ManagedZone.",
    method: "PATCH",
    path: MZ1,
    operationId: "dns.managedZones.patch",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query(clientOperationId),
        body: managedZoneBody,
      })
      .strict(),
    run: (client, input) =>
      client.patchManagedZone(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zones_update",
    description: "Updates an existing ManagedZone.",
    method: "PUT",
    path: MZ1,
    operationId: "dns.managedZones.update",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query(clientOperationId),
        body: managedZoneBody,
      })
      .strict(),
    run: (client, input) =>
      client.updateManagedZone(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_changes_list",
    description: "Enumerates Changes to a ResourceRecordSet collection.",
    method: "GET",
    path: `${MZ1}/changes`,
    operationId: "dns.changes.list",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query({
          ...pageQuery,
          sortBy: z.enum(["CHANGE_SEQUENCE"]).optional(),
          sortOrder: z.string().max(64).optional(),
        }),
      })
      .strict(),
    run: (client, input) =>
      client.listChanges(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        callOptions(input)
      ),
  },
  {
    name: "dns_changes_create",
    description: "Atomically updates the ResourceRecordSet collection.",
    method: "POST",
    path: `${MZ1}/changes`,
    operationId: "dns.changes.create",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query(clientOperationId),
        body: changeBody,
      })
      .strict(),
    run: (client, input) =>
      client.createChange(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_changes_get",
    description: "Fetches the representation of an existing Change.",
    method: "GET",
    path: `${MZ1}/changes/{changeId}`,
    operationId: "dns.changes.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        changeId: z.string().min(1).max(255).describe("Change identifier"),
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getChange(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        pathString(input.changeId),
        callOptions(input)
      ),
  },
  {
    name: "dns_dns_keys_list",
    description: "Enumerates DnsKeys of a ResourceRecordSet collection.",
    method: "GET",
    path: `${MZ1}/dnsKeys`,
    operationId: "dns.dnsKeys.list",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query({ ...pageQuery, digestType: z.string().max(64).optional() }),
      })
      .strict(),
    run: (client, input) =>
      client.listDnsKeys(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        callOptions(input)
      ),
  },
  {
    name: "dns_dns_keys_get",
    description: "Fetches the representation of an existing DnsKey.",
    method: "GET",
    path: `${MZ1}/dnsKeys/{dnsKeyId}`,
    operationId: "dns.dnsKeys.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        dnsKeyId: z.string().min(1).max(255).describe("DNSSEC key identifier"),
        query: query({ ...clientOperationId, digestType: z.string().max(64).optional() }),
      })
      .strict(),
    run: (client, input) =>
      client.getDnsKey(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        pathString(input.dnsKeyId),
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zone_operations_list",
    description: "Enumerates Operations for the given ManagedZone.",
    method: "GET",
    path: `${MZ1}/operations`,
    operationId: "dns.managedZoneOperations.list",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query({ ...pageQuery, sortBy: z.enum(["START_TIME", "ID"]).optional() }),
      })
      .strict(),
    run: (client, input) =>
      client.listManagedZoneOperations(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zone_operations_get",
    description: "Fetches the representation of an existing Operation.",
    method: "GET",
    path: `${MZ1}/operations/{operation}`,
    operationId: "dns.managedZoneOperations.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        operation: z.string().min(1).max(255).describe("Operation id"),
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getManagedZoneOperation(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        pathString(input.operation),
        callOptions(input)
      ),
  },
  {
    name: "dns_resource_record_sets_list",
    description: "Enumerates ResourceRecordSets that you have created but not yet deleted.",
    method: "GET",
    path: `${MZ1}/rrsets`,
    operationId: "dns.resourceRecordSets.list",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query({
          ...pageQuery,
          name: z.string().max(2048).optional(),
          type: z.string().max(64).optional(),
        }),
      })
      .strict(),
    run: (client, input) =>
      client.listResourceRecordSets(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        callOptions(input)
      ),
  },
  {
    name: "dns_resource_record_sets_create",
    description: "Creates a new ResourceRecordSet.",
    method: "POST",
    path: `${MZ1}/rrsets`,
    operationId: "dns.resourceRecordSets.create",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        query: query(clientOperationId),
        body: rrsetBody,
      })
      .strict(),
    run: (client, input) =>
      client.createResourceRecordSet(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_resource_record_sets_delete",
    description: "Deletes a previously created ResourceRecordSet.",
    method: "DELETE",
    path: `${MZ1}/rrsets/{name}/{type}`,
    operationId: "dns.resourceRecordSets.delete",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        name: z.string().min(1).max(2048).describe("Fully qualified domain name"),
        type: z.string().min(1).max(64).describe("RRSet type, e.g. A"),
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.deleteResourceRecordSet(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        pathString(input.name),
        pathString(input.type),
        callOptions(input)
      ),
  },
  {
    name: "dns_resource_record_sets_get",
    description: "Fetches the representation of an existing ResourceRecordSet.",
    method: "GET",
    path: `${MZ1}/rrsets/{name}/{type}`,
    operationId: "dns.resourceRecordSets.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        name: z.string().min(1).max(2048).describe("Fully qualified domain name"),
        type: z.string().min(1).max(64).describe("RRSet type, e.g. A"),
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getResourceRecordSet(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        pathString(input.name),
        pathString(input.type),
        callOptions(input)
      ),
  },
  {
    name: "dns_resource_record_sets_patch",
    description: "Applies a partial update to an existing ResourceRecordSet.",
    method: "PATCH",
    path: `${MZ1}/rrsets/{name}/{type}`,
    operationId: "dns.resourceRecordSets.patch",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        managedZone: zoneParam,
        name: z.string().min(1).max(2048).describe("Fully qualified domain name"),
        type: z.string().min(1).max(64).describe("RRSet type, e.g. A"),
        query: query(clientOperationId),
        body: rrsetBody,
      })
      .strict(),
    run: (client, input) =>
      client.patchResourceRecordSet(
        pathString(input.project),
        pathString(input.location),
        pathString(input.managedZone),
        pathString(input.name),
        pathString(input.type),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_policies_list",
    description: "Enumerates all Policies associated with a project.",
    method: "GET",
    path: `${P}/policies`,
    operationId: "dns.policies.list",
    schema: z.object({ project: projectParam, location: locationParam, query: query(pageQuery) }).strict(),
    run: (client, input) =>
      client.listPolicies(pathString(input.project), pathString(input.location), callOptions(input)),
  },
  {
    name: "dns_policies_create",
    description: "Creates a new Policy.",
    method: "POST",
    path: `${P}/policies`,
    operationId: "dns.policies.create",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        query: query(clientOperationId),
        body: policyBody,
      })
      .strict(),
    run: (client, input) =>
      client.createPolicy(
        pathString(input.project),
        pathString(input.location),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_policies_delete",
    description: "Deletes a previously created Policy. Fails if the policy is still referenced by a network.",
    method: "DELETE",
    path: `${P}/policies/{policy}`,
    operationId: "dns.policies.delete",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        policy: policyParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.deletePolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.policy),
        callOptions(input)
      ),
  },
  {
    name: "dns_policies_get",
    description: "Fetches the representation of an existing Policy.",
    method: "GET",
    path: `${P}/policies/{policy}`,
    operationId: "dns.policies.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        policy: policyParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getPolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.policy),
        callOptions(input)
      ),
  },
  {
    name: "dns_policies_patch",
    description: "Applies a partial update to an existing Policy.",
    method: "PATCH",
    path: `${P}/policies/{policy}`,
    operationId: "dns.policies.patch",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        policy: policyParam,
        query: query(clientOperationId),
        body: policyBody,
      })
      .strict(),
    run: (client, input) =>
      client.patchPolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.policy),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_policies_update",
    description: "Updates an existing Policy.",
    method: "PUT",
    path: `${P}/policies/{policy}`,
    operationId: "dns.policies.update",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        policy: policyParam,
        query: query(clientOperationId),
        body: policyBody,
      })
      .strict(),
    run: (client, input) =>
      client.updatePolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.policy),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policies_list",
    description: "Enumerates all Response Policies associated with a project.",
    method: "GET",
    path: `${P}/responsePolicies`,
    operationId: "dns.responsePolicies.list",
    schema: z.object({ project: projectParam, location: locationParam, query: query(pageQuery) }).strict(),
    run: (client, input) =>
      client.listResponsePolicies(pathString(input.project), pathString(input.location), callOptions(input)),
  },
  {
    name: "dns_response_policies_create",
    description: "Creates a new Response Policy.",
    method: "POST",
    path: `${P}/responsePolicies`,
    operationId: "dns.responsePolicies.create",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        query: query(clientOperationId),
        body: responsePolicyBody,
      })
      .strict(),
    run: (client, input) =>
      client.createResponsePolicy(
        pathString(input.project),
        pathString(input.location),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policies_delete",
    description: "Deletes a previously created Response Policy. Fails if the policy is non-empty.",
    method: "DELETE",
    path: RP1,
    operationId: "dns.responsePolicies.delete",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.deleteResponsePolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policies_get",
    description: "Fetches the representation of an existing Response Policy.",
    method: "GET",
    path: RP1,
    operationId: "dns.responsePolicies.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getResponsePolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policies_patch",
    description: "Applies a partial update to an existing Response Policy.",
    method: "PATCH",
    path: RP1,
    operationId: "dns.responsePolicies.patch",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        query: query(clientOperationId),
        body: responsePolicyBody,
      })
      .strict(),
    run: (client, input) =>
      client.patchResponsePolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policies_update",
    description: "Updates an existing Response Policy.",
    method: "PUT",
    path: RP1,
    operationId: "dns.responsePolicies.update",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        query: query(clientOperationId),
        body: responsePolicyBody,
      })
      .strict(),
    run: (client, input) =>
      client.updateResponsePolicy(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policy_rules_list",
    description: "Enumerates all Response Policy Rules associated with a project.",
    method: "GET",
    path: `${RP1}/rules`,
    operationId: "dns.responsePolicyRules.list",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        query: query(pageQuery),
      })
      .strict(),
    run: (client, input) =>
      client.listResponsePolicyRules(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policy_rules_create",
    description: "Creates a new Response Policy Rule.",
    method: "POST",
    path: `${RP1}/rules`,
    operationId: "dns.responsePolicyRules.create",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        query: query(clientOperationId),
        body: responsePolicyRuleBody,
      })
      .strict(),
    run: (client, input) =>
      client.createResponsePolicyRule(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policy_rules_delete",
    description: "Deletes a previously created Response Policy Rule.",
    method: "DELETE",
    path: `${RP1}/rules/{responsePolicyRule}`,
    operationId: "dns.responsePolicyRules.delete",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        responsePolicyRule: responsePolicyRuleParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.deleteResponsePolicyRule(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        pathString(input.responsePolicyRule),
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policy_rules_get",
    description: "Fetches the representation of an existing Response Policy Rule.",
    method: "GET",
    path: `${RP1}/rules/{responsePolicyRule}`,
    operationId: "dns.responsePolicyRules.get",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        responsePolicyRule: responsePolicyRuleParam,
        query: query(clientOperationId),
      })
      .strict(),
    run: (client, input) =>
      client.getResponsePolicyRule(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        pathString(input.responsePolicyRule),
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policy_rules_patch",
    description: "Applies a partial update to an existing Response Policy Rule.",
    method: "PATCH",
    path: `${RP1}/rules/{responsePolicyRule}`,
    operationId: "dns.responsePolicyRules.patch",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        responsePolicyRule: responsePolicyRuleParam,
        query: query(clientOperationId),
        body: responsePolicyRuleBody,
      })
      .strict(),
    run: (client, input) =>
      client.patchResponsePolicyRule(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        pathString(input.responsePolicyRule),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_response_policy_rules_update",
    description: "Updates an existing Response Policy Rule.",
    method: "PUT",
    path: `${RP1}/rules/{responsePolicyRule}`,
    operationId: "dns.responsePolicyRules.update",
    schema: z
      .object({
        project: projectParam,
        location: locationParam,
        responsePolicy: responsePolicyParam,
        responsePolicyRule: responsePolicyRuleParam,
        query: query(clientOperationId),
        body: responsePolicyRuleBody,
      })
      .strict(),
    run: (client, input) =>
      client.updateResponsePolicyRule(
        pathString(input.project),
        pathString(input.location),
        pathString(input.responsePolicy),
        pathString(input.responsePolicyRule),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
  {
    name: "dns_managed_zones_get_iam_policy",
    description: "Gets the access control policy for a resource.",
    method: "POST",
    path: "/dns/v2/{resource}:getIamPolicy",
    operationId: "dns.managedZones.getIamPolicy",
    schema: z.object({ resource: resourceParam, body: getIamPolicyBody }).strict(),
    run: (client, input) =>
      client.getIamPolicy(pathString(input.resource), isRecord(input.body) ? input.body : {}, callOptions(input)),
  },
  {
    name: "dns_managed_zones_set_iam_policy",
    description: "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/dns/v2/{resource}:setIamPolicy",
    operationId: "dns.managedZones.setIamPolicy",
    schema: z.object({ resource: resourceParam, body: iamPolicyBody }).strict(),
    run: (client, input) =>
      client.setIamPolicy(pathString(input.resource), isRecord(input.body) ? input.body : {}, callOptions(input)),
  },
  {
    name: "dns_managed_zones_test_iam_permissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/dns/v2/{resource}:testIamPermissions",
    operationId: "dns.managedZones.testIamPermissions",
    schema: z.object({ resource: resourceParam, body: testIamPermissionsBody }).strict(),
    run: (client, input) =>
      client.testIamPermissions(
        pathString(input.resource),
        isRecord(input.body) ? input.body : {},
        callOptions(input)
      ),
  },
];

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toTool(client: CloudDnsClient, spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let safeInput: unknown;
      try {
        assertSafeInput(input);
        safeInput = sanitizeJson(input);
      } catch (error) {
        return errorResult(error);
      }
      const parsed = spec.schema.safeParse(safeInput);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.message.slice(0, 500)));
      }
      try {
        return textResult(await spec.run(client, parsed.data as JsonObject));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudDnsClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => toTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudDnsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudDnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudDnsClient());

export type { ClientOptions };
