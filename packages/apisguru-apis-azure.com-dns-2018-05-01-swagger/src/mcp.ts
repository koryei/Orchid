import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CloudError,
  type DnsResourceReferenceResult,
  type RecordSet,
  type RecordSetListResult,
  type RecordType,
  type Zone,
  type ZoneListResult,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure DNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-dns-2018-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const ZONES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones";
const ZONES_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones";
const ZONE_PATH = `${ZONES_RG_PATH}/{zoneName}`;
const DNS_REFERENCE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/getDnsResourceReference";
const RECORD_SETS_ALL_PATH = `${ZONE_PATH}/all`;
const RECORD_SETS_PATH = `${ZONE_PATH}/recordsets`;
const RECORD_SETS_TYPE_PATH = `${ZONE_PATH}/{recordType}`;
const RECORD_SET_PATH = `${RECORD_SETS_TYPE_PATH}/{relativeRecordSetName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Specifies the Azure subscription ID, which uniquely identifies the Microsoft Azure subscription.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const zoneNameSchema = z.string().min(1).describe("The name of the DNS zone (without a terminating dot).");

const recordTypeSchema = z
  .enum(["A", "AAAA", "CAA", "CNAME", "MX", "NS", "PTR", "SOA", "SRV", "TXT"])
  .describe("The type of DNS record in this record set.");

const relativeRecordSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the record set, relative to the name of the zone.");

const ifMatchSchema = z
  .string()
  .optional()
  .describe("The etag of the resource. Omit to always overwrite; specify the last-seen etag to guard concurrency.");

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe("Set to '*' to allow creation but prevent updating an existing resource.");

const topSchema = z
  .number()
  .int()
  .optional()
  .describe("The maximum number of record sets to return. If not specified, returns up to 100 record sets.");

const recordSetNameSuffixSchema = z
  .string()
  .optional()
  .describe("The suffix label used to filter the record set enumerations.");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags.");

const subResourceSchema = z.object({ id: z.string().optional() }).describe("A reference to another resource.");

const recordSetSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        TTL: z.number().optional(),
        ARecords: z.array(z.object({ ipv4Address: z.string().optional() })).optional(),
        AAAARecords: z.array(z.object({ ipv6Address: z.string().optional() })).optional(),
        CNAMERecord: z.object({ cname: z.string().optional() }).optional(),
        MXRecords: z.array(z.object({ exchange: z.string().optional(), preference: z.number().optional() })).optional(),
        NSRecords: z.array(z.object({ nsdname: z.string().optional() })).optional(),
        PTRRecords: z.array(z.object({ ptrdname: z.string().optional() })).optional(),
        SRVRecords: z
          .array(
            z.object({
              port: z.number().optional(),
              priority: z.number().optional(),
              target: z.string().optional(),
              weight: z.number().optional(),
            })
          )
          .optional(),
        TXTRecords: z.array(z.object({ value: z.array(z.string()).optional() })).optional(),
        caaRecords: z
          .array(z.object({ flags: z.number().optional(), tag: z.string().optional(), value: z.string().optional() }))
          .optional(),
        SOARecord: z
          .object({
            email: z.string().optional(),
            expireTime: z.number().optional(),
            host: z.string().optional(),
            minimumTTL: z.number().optional(),
            refreshTime: z.number().optional(),
            retryTime: z.number().optional(),
            serialNumber: z.number().optional(),
          })
          .optional(),
        metadata: z.record(z.string()).optional(),
        fqdn: z.string().optional(),
        provisioningState: z.string().optional(),
        targetResource: subResourceSchema.optional(),
      })
      .optional(),
  })
  .describe("Describes a DNS record set (a collection of DNS records with the same name and type).");

const zoneSchema = z
  .object({
    location: z.string().describe("Resource location."),
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: tagsSchema,
    properties: z
      .object({
        zoneType: z.enum(["Public", "Private"]).optional(),
        registrationVirtualNetworks: z.array(subResourceSchema).optional(),
        resolutionVirtualNetworks: z.array(subResourceSchema).optional(),
        maxNumberOfRecordSets: z.number().optional(),
        numberOfRecordSets: z.number().optional(),
        nameServers: z.array(z.string()).optional(),
      })
      .optional(),
  })
  .describe("Describes a DNS zone.");

const zoneUpdateSchema = z.object({ tags: tagsSchema }).describe("Describes a request to update a DNS zone.");

const dnsResourceReferenceRequestSchema = z
  .object({
    properties: z
      .object({ targetResources: z.array(subResourceSchema).optional() })
      .optional(),
  })
  .describe("Properties for the dns resource reference request.");

const zonesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    top: topSchema,
  })
  .strict();

const zonesListByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: topSchema,
  })
  .strict();

const zoneResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const zoneCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: zoneSchema,
  })
  .strict();

const zoneUpdateParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    ifMatch: ifMatchSchema,
    body: zoneUpdateSchema,
  })
  .strict();

const dnsResourceReferenceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: dnsResourceReferenceRequestSchema,
  })
  .strict();

const recordSetsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    top: topSchema,
    recordSetNameSuffix: recordSetNameSuffixSchema,
  })
  .strict();

const recordSetsListByTypeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    top: topSchema,
    recordSetNameSuffix: recordSetNameSuffixSchema,
  })
  .strict();

const recordSetResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    relativeRecordSetName: relativeRecordSetNameSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const recordSetCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    relativeRecordSetName: relativeRecordSetNameSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: recordSetSchema,
  })
  .strict();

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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const body = error instanceof ApiError ? (error.body as CloudError | undefined) : undefined;
  const armCode = body?.error?.code;
  const prefix = status > 0 ? `${status}` : "";
  const code = armCode ? ` ${armCode}` : "";
  return {
    content: [{ type: "text", text: `${prefix}${code}: ${message}`.replace(/^: /, "") }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "zones_list",
      description: `Lists the DNS zones in all resource groups in a subscription from GET ${ZONES_PATH}.`,
      method: "GET",
      path: ZONES_PATH,
      operationId: "Zones_List",
      inputSchema: zonesListSchema,
      handler: (input) =>
        run(zonesListSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.zonesList({ subscriptionId: parsed.subscriptionId, top: parsed.top })
        ),
    },
    {
      name: "dns_resource_reference_get_by_target_resources",
      description: `Returns the DNS records specified by the referencing targetResourceIds from POST ${DNS_REFERENCE_PATH}.`,
      method: "POST",
      path: DNS_REFERENCE_PATH,
      operationId: "DnsResourceReference_GetByTargetResources",
      inputSchema: dnsResourceReferenceSchema,
      handler: (input) =>
        run(dnsResourceReferenceSchema, input, async (parsed): Promise<DnsResourceReferenceResult> =>
          client.dnsResourceReferenceGetByTargetResources({
            subscriptionId: parsed.subscriptionId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "zones_list_by_resource_group",
      description: `Lists the DNS zones within a resource group from GET ${ZONES_RG_PATH}.`,
      method: "GET",
      path: ZONES_RG_PATH,
      operationId: "Zones_ListByResourceGroup",
      inputSchema: zonesListByResourceGroupSchema,
      handler: (input) =>
        run(zonesListByResourceGroupSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.zonesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            top: parsed.top,
          })
        ),
    },
    {
      name: "zones_get",
      description: `Gets a DNS zone from GET ${ZONE_PATH}.`,
      method: "GET",
      path: ZONE_PATH,
      operationId: "Zones_Get",
      inputSchema: zoneResourceSchema,
      handler: (input) =>
        run(zoneResourceSchema, input, async (parsed): Promise<Zone> =>
          client.zonesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
          })
        ),
    },
    {
      name: "zones_create_or_update",
      description: `Creates or updates a DNS zone from PUT ${ZONE_PATH}.`,
      method: "PUT",
      path: ZONE_PATH,
      operationId: "Zones_CreateOrUpdate",
      inputSchema: zoneCreateSchema,
      handler: (input) =>
        run(zoneCreateSchema, input, async (parsed): Promise<Zone> =>
          client.zonesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            body: parsed.body as Zone,
          })
        ),
    },
    {
      name: "zones_update",
      description: `Updates a DNS zone without touching its record sets from PATCH ${ZONE_PATH}.`,
      method: "PATCH",
      path: ZONE_PATH,
      operationId: "Zones_Update",
      inputSchema: zoneUpdateParamsSchema,
      handler: (input) =>
        run(zoneUpdateParamsSchema, input, async (parsed): Promise<Zone> =>
          client.zonesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "zones_delete",
      description: `Deletes a DNS zone and every record in it from DELETE ${ZONE_PATH}.`,
      method: "DELETE",
      path: ZONE_PATH,
      operationId: "Zones_Delete",
      inputSchema: zoneResourceSchema,
      handler: (input) =>
        run(zoneResourceSchema, input, async (parsed): Promise<undefined> => {
          await client.zonesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            ifMatch: parsed.ifMatch,
          });
          return undefined;
        }),
    },
    {
      name: "record_sets_list_all_by_dns_zone",
      description: `Lists all record sets in a DNS zone from GET ${RECORD_SETS_ALL_PATH}.`,
      method: "GET",
      path: RECORD_SETS_ALL_PATH,
      operationId: "RecordSets_ListAllByDnsZone",
      inputSchema: recordSetsListSchema,
      handler: (input) =>
        run(recordSetsListSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.recordSetsListAllByDnsZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "record_sets_list_by_dns_zone",
      description: `Lists all record sets in a DNS zone from GET ${RECORD_SETS_PATH}.`,
      method: "GET",
      path: RECORD_SETS_PATH,
      operationId: "RecordSets_ListByDnsZone",
      inputSchema: recordSetsListSchema,
      handler: (input) =>
        run(recordSetsListSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.recordSetsListByDnsZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "record_sets_list_by_type",
      description: `Lists the record sets of a specified type in a DNS zone from GET ${RECORD_SETS_TYPE_PATH}.`,
      method: "GET",
      path: RECORD_SETS_TYPE_PATH,
      operationId: "RecordSets_ListByType",
      inputSchema: recordSetsListByTypeSchema,
      handler: (input) =>
        run(recordSetsListByTypeSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.recordSetsListByType({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "record_sets_get",
      description: `Gets a record set from GET ${RECORD_SET_PATH}.`,
      method: "GET",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_Get",
      inputSchema: recordSetResourceSchema,
      handler: (input) =>
        run(recordSetResourceSchema, input, async (parsed): Promise<RecordSet> =>
          client.recordSetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
          })
        ),
    },
    {
      name: "record_sets_create_or_update",
      description: `Creates or updates a record set within a DNS zone from PUT ${RECORD_SET_PATH}.`,
      method: "PUT",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_CreateOrUpdate",
      inputSchema: recordSetCreateSchema,
      handler: (input) =>
        run(recordSetCreateSchema, input, async (parsed): Promise<RecordSet> =>
          client.recordSetsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            body: parsed.body as RecordSet,
          })
        ),
    },
    {
      name: "record_sets_update",
      description: `Updates a record set within a DNS zone from PATCH ${RECORD_SET_PATH}.`,
      method: "PATCH",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_Update",
      inputSchema: recordSetCreateSchema,
      handler: (input) =>
        run(recordSetCreateSchema, input, async (parsed): Promise<RecordSet> =>
          client.recordSetsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            ifMatch: parsed.ifMatch,
            body: parsed.body as RecordSet,
          })
        ),
    },
    {
      name: "record_sets_delete",
      description: `Deletes a record set from a DNS zone from DELETE ${RECORD_SET_PATH}.`,
      method: "DELETE",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_Delete",
      inputSchema: recordSetResourceSchema,
      handler: (input) =>
        run(recordSetResourceSchema, input, async (parsed): Promise<undefined> => {
          await client.recordSetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            ifMatch: parsed.ifMatch,
          });
          return undefined;
        }),
    },
  ];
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

export type { ClientOptions };
