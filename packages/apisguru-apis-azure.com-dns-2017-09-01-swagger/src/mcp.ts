import { z } from "zod";
import { DnsClient, type ClientOptions, type RecordType } from "./client.js";

const recordTypeSchema = z
  .enum(["A", "AAAA", "CAA", "CNAME", "MX", "NS", "PTR", "SOA", "SRV", "TXT"])
  .describe("The type of DNS record set.");

const metadataSchema = z.record(z.string()).describe("The metadata attached to the record set.");

const recordSetPropertiesSchema = z
  .object({
    AAAARecords: z
      .array(z.object({ ipv6Address: z.string().optional() }).strict())
      .optional()
      .describe("The list of AAAA records in the record set."),
    ARecords: z
      .array(z.object({ ipv4Address: z.string().optional() }).strict())
      .optional()
      .describe("The list of A records in the record set."),
    CNAMERecord: z
      .object({ cname: z.string().optional() })
      .strict()
      .optional()
      .describe("A CNAME record."),
    MXRecords: z
      .array(z.object({ exchange: z.string().optional(), preference: z.number().int().optional() }).strict())
      .optional()
      .describe("The list of MX records in the record set."),
    NSRecords: z
      .array(z.object({ nsdname: z.string().optional() }).strict())
      .optional()
      .describe("The list of NS records in the record set."),
    PTRRecords: z
      .array(z.object({ ptrdname: z.string().optional() }).strict())
      .optional()
      .describe("The list of PTR records in the record set."),
    SOARecord: z
      .object({
        email: z.string().optional(),
        expireTime: z.number().int().optional(),
        host: z.string().optional(),
        minimumTTL: z.number().int().optional(),
        refreshTime: z.number().int().optional(),
        retryTime: z.number().int().optional(),
        serialNumber: z.number().int().optional(),
      })
      .strict()
      .optional()
      .describe("An SOA record."),
    SRVRecords: z
      .array(
        z
          .object({
            port: z.number().int().optional(),
            priority: z.number().int().optional(),
            target: z.string().optional(),
            weight: z.number().int().optional(),
          })
          .strict()
      )
      .optional()
      .describe("The list of SRV records in the record set."),
    TTL: z.number().int().optional().describe("The TTL (time-to-live) of the records in the record set."),
    TXTRecords: z
      .array(z.object({ value: z.array(z.string()).optional() }).strict())
      .optional()
      .describe("The list of TXT records in the record set."),
    caaRecords: z
      .array(z.object({ flags: z.number().int().optional(), tag: z.string().optional(), value: z.string().optional() }).strict())
      .optional()
      .describe("The list of CAA records in the record set."),
    fqdn: z.string().optional().describe("Fully qualified domain name of the record set."),
    metadata: metadataSchema.optional(),
  })
  .strict();

const zonePropertiesSchema = z
  .object({
    maxNumberOfRecordSets: z.number().int().optional(),
    nameServers: z.array(z.string()).optional(),
    numberOfRecordSets: z.number().int().optional(),
  })
  .strict();

const zoneSchema = z
  .object({
    etag: z.string().optional().describe("The etag of the zone."),
    id: z.string().optional(),
    location: z.string().describe("The geo-location where the resource lives."),
    name: z.string().optional(),
    properties: zonePropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional(),
  })
  .strict();

const recordSetSchema = z
  .object({
    etag: z.string().optional().describe("The etag of the record set."),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: recordSetPropertiesSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const zoneName = z.string().min(1).describe("The name of the DNS zone (without a terminating dot).");
const relativeRecordSetName = z
  .string()
  .min(1)
  .describe("The name of the record set, relative to the name of the zone.");
const top = z.number().int().optional().describe("The maximum number of items to return.");
const recordsetnamesuffix = z
  .string()
  .optional()
  .describe("The suffix label used to filter the record set enumeration.");
const ifMatch = z
  .string()
  .optional()
  .describe("The etag of the resource, used to prevent accidental concurrent changes.");
const ifNoneMatch = z
  .string()
  .optional()
  .describe("Set to '*' to allow creation but prevent updating an existing resource.");

export const ZonesListInput = z.object({ subscriptionId, top }).strict();
export const ZonesListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName, top }).strict();
export const ZonesDeleteInput = z.object({ subscriptionId, resourceGroupName, zoneName, ifMatch }).strict();
export const ZonesGetInput = z.object({ subscriptionId, resourceGroupName, zoneName }).strict();
export const ZonesCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, zoneName, ifMatch, ifNoneMatch, body: zoneSchema })
  .strict();
export const RecordSetsListByDnsZoneInput = z
  .object({ subscriptionId, resourceGroupName, zoneName, top, recordsetnamesuffix })
  .strict();
export const RecordSetsListByTypeInput = z
  .object({ subscriptionId, resourceGroupName, zoneName, recordType: recordTypeSchema, top, recordsetnamesuffix })
  .strict();
export const RecordSetsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, zoneName, recordType: recordTypeSchema, relativeRecordSetName, ifMatch })
  .strict();
export const RecordSetsGetInput = z
  .object({ subscriptionId, resourceGroupName, zoneName, recordType: recordTypeSchema, relativeRecordSetName })
  .strict();
export const RecordSetsUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    zoneName,
    recordType: recordTypeSchema,
    relativeRecordSetName,
    ifMatch,
    body: recordSetSchema,
  })
  .strict();
export const RecordSetsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    zoneName,
    recordType: recordTypeSchema,
    relativeRecordSetName,
    ifMatch,
    ifNoneMatch,
    body: recordSetSchema,
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new DnsClient(options);
  return [
    {
      name: "dns_zones_list",
      description: "Lists the DNS zones in all resource groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
      operationId: "Zones_List",
      inputSchema: ZonesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ZonesListInput.parse(input);
        return client.listZones(parsed);
      },
    },
    {
      name: "dns_zones_list_by_resource_group",
      description: "Lists the DNS zones within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
      operationId: "Zones_ListByResourceGroup",
      inputSchema: ZonesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ZonesListByResourceGroupInput.parse(input);
        return client.listZonesByResourceGroup(parsed);
      },
    },
    {
      name: "dns_zones_delete",
      description: "Deletes a DNS zone. All DNS records in the zone are deleted as well.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_Delete",
      inputSchema: ZonesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ZonesDeleteInput.parse(input);
        await client.deleteZone(parsed);
        return { deleted: true };
      },
    },
    {
      name: "dns_zones_get",
      description: "Gets a DNS zone, including its properties but not its record sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_Get",
      inputSchema: ZonesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ZonesGetInput.parse(input);
        return client.getZone(parsed);
      },
    },
    {
      name: "dns_zones_create_or_update",
      description: "Creates or updates a DNS zone without modifying the records within the zone.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_CreateOrUpdate",
      inputSchema: ZonesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ZonesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateZone(parsed);
      },
    },
    {
      name: "dns_recordsets_list_by_dns_zone",
      description: "Lists all record sets in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
      operationId: "RecordSets_ListByDnsZone",
      inputSchema: RecordSetsListByDnsZoneInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecordSetsListByDnsZoneInput.parse(input);
        return client.listRecordSetsByDnsZone(parsed);
      },
    },
    {
      name: "dns_recordsets_list_by_type",
      description: "Lists the record sets of a specified type in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
      operationId: "RecordSets_ListByType",
      inputSchema: RecordSetsListByTypeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecordSetsListByTypeInput.parse(input);
        return client.listRecordSetsByType({ ...parsed, recordType: parsed.recordType as RecordType });
      },
    },
    {
      name: "dns_recordsets_delete",
      description: "Deletes a record set from a DNS zone. This operation cannot be undone.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Delete",
      inputSchema: RecordSetsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecordSetsDeleteInput.parse(input);
        await client.deleteRecordSet({ ...parsed, recordType: parsed.recordType as RecordType });
        return { deleted: true };
      },
    },
    {
      name: "dns_recordsets_get",
      description: "Gets a record set from a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Get",
      inputSchema: RecordSetsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecordSetsGetInput.parse(input);
        return client.getRecordSet({ ...parsed, recordType: parsed.recordType as RecordType });
      },
    },
    {
      name: "dns_recordsets_update",
      description: "Updates a record set within a DNS zone.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Update",
      inputSchema: RecordSetsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecordSetsUpdateInput.parse(input);
        return client.updateRecordSet({ ...parsed, recordType: parsed.recordType as RecordType });
      },
    },
    {
      name: "dns_recordsets_create_or_update",
      description: "Creates or updates a record set within a DNS zone.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_CreateOrUpdate",
      inputSchema: RecordSetsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecordSetsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateRecordSet({ ...parsed, recordType: parsed.recordType as RecordType });
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
