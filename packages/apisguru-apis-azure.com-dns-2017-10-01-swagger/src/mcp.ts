import { z } from "zod";
import {
  ApiError,
  DnsClient,
  type RecordSet,
  type RecordSetListResult,
  type Zone,
  type ZoneListResult,
  type ZoneUpdate,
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

const SERVER_NAME = "apisguru-apis-azure.com-dns-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group (case insensitive).");
const zoneNameSchema = z.string().min(1).describe("The name of the DNS zone (without a terminating dot).");
const recordTypeSchema = z
  .enum(["A", "AAAA", "CAA", "CNAME", "MX", "NS", "PTR", "SOA", "SRV", "TXT"])
  .describe("The type of DNS record in this record set.");
const relativeRecordSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the record set, relative to the name of the zone (use @ for the apex).");
const topSchema = z.number().int().optional().describe("The maximum number of entries to return.");
const recordSetNameSuffixSchema = z
  .string()
  .optional()
  .describe("Only return record sets whose name ends with .<suffix>.");
const ifMatchSchema = z.string().optional().describe("The etag of the resource for optimistic concurrency.");
const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe("Set to '*' to allow creation but prevent updates of an existing resource.");

const aRecordSchema = z.object({ ipv4Address: z.string().optional().describe("The IPv4 address.") }).strict();
const aaaaRecordSchema = z.object({ ipv6Address: z.string().optional().describe("The IPv6 address.") }).strict();
const caaRecordSchema = z
  .object({
    flags: z.number().int().optional().describe("The flags for this CAA record."),
    tag: z.string().optional().describe("The tag for this CAA record."),
    value: z.string().optional().describe("The value for this CAA record."),
  })
  .strict();
const cnameRecordSchema = z.object({ cname: z.string().optional().describe("The canonical name.") }).strict();
const mxRecordSchema = z
  .object({
    exchange: z.string().optional().describe("The mail host domain name."),
    preference: z.number().int().optional().describe("The preference value."),
  })
  .strict();
const nsRecordSchema = z.object({ nsdname: z.string().optional().describe("The name server name.") }).strict();
const ptrRecordSchema = z.object({ ptrdname: z.string().optional().describe("The PTR target domain name.") }).strict();
const soaRecordSchema = z
  .object({
    email: z.string().optional().describe("The email contact."),
    expireTime: z.number().int().optional().describe("The expire time."),
    host: z.string().optional().describe("The authoritative name server."),
    minimumTTL: z.number().int().optional().describe("The minimum TTL."),
    refreshTime: z.number().int().optional().describe("The refresh value."),
    retryTime: z.number().int().optional().describe("The retry time."),
    serialNumber: z.number().int().optional().describe("The serial number."),
  })
  .strict();
const srvRecordSchema = z
  .object({
    port: z.number().int().optional().describe("The port value."),
    priority: z.number().int().optional().describe("The priority value."),
    target: z.string().optional().describe("The target domain name."),
    weight: z.number().int().optional().describe("The weight value."),
  })
  .strict();
const txtRecordSchema = z
  .object({ value: z.array(z.string()).optional().describe("The text values.") })
  .strict();

const zonePropertiesSchema = z
  .object({
    maxNumberOfRecordSets: z.number().int().optional().describe("The maximum number of record sets."),
    nameServers: z.array(z.string()).optional().describe("The name servers for this zone."),
    numberOfRecordSets: z.number().int().optional().describe("The current number of record sets."),
  })
  .strict();

const zoneSchema: z.ZodType<Zone> = z
  .object({
    etag: z.string().optional().describe("The etag of the zone."),
    id: z.string().optional().describe("The resource ID."),
    location: z.string().describe("The geo-location where the resource lives."),
    name: z.string().optional().describe("The name of the resource."),
    properties: zonePropertiesSchema.optional().describe("The zone properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const zoneUpdateSchema: z.ZodType<ZoneUpdate> = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const recordSetPropertiesSchema = z
  .object({
    AAAARecords: z.array(aaaaRecordSchema).optional().describe("The list of AAAA records."),
    ARecords: z.array(aRecordSchema).optional().describe("The list of A records."),
    CNAMERecord: cnameRecordSchema.optional().describe("The CNAME record."),
    MXRecords: z.array(mxRecordSchema).optional().describe("The list of MX records."),
    NSRecords: z.array(nsRecordSchema).optional().describe("The list of NS records."),
    PTRRecords: z.array(ptrRecordSchema).optional().describe("The list of PTR records."),
    SOARecord: soaRecordSchema.optional().describe("The SOA record."),
    SRVRecords: z.array(srvRecordSchema).optional().describe("The list of SRV records."),
    TTL: z.number().int().optional().describe("The TTL of the records in the record set."),
    TXTRecords: z.array(txtRecordSchema).optional().describe("The list of TXT records."),
    caaRecords: z.array(caaRecordSchema).optional().describe("The list of CAA records."),
    fqdn: z.string().optional().describe("Fully qualified domain name of the record set."),
    metadata: z.record(z.string()).optional().describe("The metadata attached to the record set."),
  })
  .strict();

const recordSetSchema: z.ZodType<RecordSet> = z
  .object({
    etag: z.string().optional().describe("The etag of the record set."),
    id: z.string().optional().describe("The ID of the record set."),
    name: z.string().optional().describe("The name of the record set."),
    properties: recordSetPropertiesSchema.optional().describe("The record set properties."),
    type: z.string().optional().describe("The type of the record set."),
  })
  .strict();

const zoneKeySchema = z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict();

const zoneTargetSchema = zoneKeySchema.extend({ zoneName: zoneNameSchema }).strict();

const zonesListSchema = z.object({ subscriptionId: subscriptionIdSchema, top: topSchema }).strict();

const zonesListByResourceGroupSchema = zoneKeySchema.extend({ top: topSchema }).strict();

const zoneDeleteSchema = zoneTargetSchema.extend({ ifMatch: ifMatchSchema }).strict();

const zoneCreateSchema = zoneTargetSchema
  .extend({ body: zoneSchema.describe("Parameters supplied to the CreateOrUpdate operation."), ifMatch: ifMatchSchema, ifNoneMatch: ifNoneMatchSchema })
  .strict();

const zoneUpdateToolSchema = zoneTargetSchema
  .extend({ body: zoneUpdateSchema.describe("Parameters supplied to the Update operation."), ifMatch: ifMatchSchema })
  .strict();

const recordSetsListSchema = zoneTargetSchema
  .extend({ top: topSchema, recordSetNameSuffix: recordSetNameSuffixSchema })
  .strict();

const recordSetsListByTypeSchema = recordSetsListSchema.extend({ recordType: recordTypeSchema }).strict();

const recordSetKeySchema = zoneTargetSchema
  .extend({ recordType: recordTypeSchema, relativeRecordSetName: relativeRecordSetNameSchema })
  .strict();

const recordSetDeleteSchema = recordSetKeySchema.extend({ ifMatch: ifMatchSchema }).strict();

const recordSetUpdateSchema = recordSetKeySchema
  .extend({ body: recordSetSchema.describe("Parameters supplied to the Update operation."), ifMatch: ifMatchSchema })
  .strict();

const recordSetCreateSchema = recordSetKeySchema
  .extend({
    body: recordSetSchema.describe("Parameters supplied to the CreateOrUpdate operation."),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DnsClient): readonly McpTool[] {
  return [
    {
      name: "zones_list",
      description: "Lists the DNS zones in all resource groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
      operationId: "Zones_List",
      inputSchema: zonesListSchema,
      handler: (input) =>
        run(
          zonesListSchema,
          input,
          async (parsed): Promise<ZoneListResult> => client.listZones(parsed.subscriptionId, { top: parsed.top })
        ),
    },
    {
      name: "zones_list_by_resource_group",
      description: "Lists the DNS zones within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
      operationId: "Zones_ListByResourceGroup",
      inputSchema: zonesListByResourceGroupSchema,
      handler: (input) =>
        run(
          zonesListByResourceGroupSchema,
          input,
          async (parsed): Promise<ZoneListResult> =>
            client.listZonesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, { top: parsed.top })
        ),
    },
    {
      name: "zones_delete",
      description: "Deletes a DNS zone. All DNS records in the zone are deleted too; this cannot be undone.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_Delete",
      inputSchema: zoneDeleteSchema,
      handler: (input) =>
        run(zoneDeleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteZone(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.zoneName,
            { ifMatch: parsed.ifMatch }
          );
          return null;
        }),
    },
    {
      name: "zones_get",
      description: "Gets a DNS zone, retrieving the zone properties but not its record sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_Get",
      inputSchema: zoneTargetSchema,
      handler: (input) =>
        run(
          zoneTargetSchema,
          input,
          async (parsed): Promise<Zone> =>
            client.getZone(parsed.subscriptionId, parsed.resourceGroupName, parsed.zoneName)
        ),
    },
    {
      name: "zones_update",
      description: "Updates a DNS zone without modifying the DNS records within the zone.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_Update",
      inputSchema: zoneUpdateToolSchema,
      handler: (input) =>
        run(
          zoneUpdateToolSchema,
          input,
          async (parsed): Promise<Zone> =>
            client.updateZone(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "zones_create_or_update",
      description: "Creates or updates a DNS zone without modifying the DNS records within the zone.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      operationId: "Zones_CreateOrUpdate",
      inputSchema: zoneCreateSchema,
      handler: (input) =>
        run(
          zoneCreateSchema,
          input,
          async (parsed): Promise<Zone> =>
            client.createOrUpdateZone(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              parsed.body,
              { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch }
            )
        ),
    },
    {
      name: "record_sets_list_all_by_dns_zone",
      description: "Lists all record sets in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all",
      operationId: "RecordSets_ListAllByDnsZone",
      inputSchema: recordSetsListSchema,
      handler: (input) =>
        run(
          recordSetsListSchema,
          input,
          async (parsed): Promise<RecordSetListResult> =>
            client.listAllRecordSetsByDnsZone(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              { top: parsed.top, recordSetNameSuffix: parsed.recordSetNameSuffix }
            )
        ),
    },
    {
      name: "record_sets_list_by_dns_zone",
      description: "Lists all record sets in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
      operationId: "RecordSets_ListByDnsZone",
      inputSchema: recordSetsListSchema,
      handler: (input) =>
        run(
          recordSetsListSchema,
          input,
          async (parsed): Promise<RecordSetListResult> =>
            client.listRecordSetsByDnsZone(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              { top: parsed.top, recordSetNameSuffix: parsed.recordSetNameSuffix }
            )
        ),
    },
    {
      name: "record_sets_list_by_type",
      description: "Lists the record sets of a specified type in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
      operationId: "RecordSets_ListByType",
      inputSchema: recordSetsListByTypeSchema,
      handler: (input) =>
        run(
          recordSetsListByTypeSchema,
          input,
          async (parsed): Promise<RecordSetListResult> =>
            client.listRecordSetsByType(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              parsed.recordType,
              { top: parsed.top, recordSetNameSuffix: parsed.recordSetNameSuffix }
            )
        ),
    },
    {
      name: "record_sets_delete",
      description: "Deletes a record set from a DNS zone. This operation cannot be undone.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Delete",
      inputSchema: recordSetDeleteSchema,
      handler: (input) =>
        run(recordSetDeleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteRecordSet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.zoneName,
            parsed.recordType,
            parsed.relativeRecordSetName,
            { ifMatch: parsed.ifMatch }
          );
          return null;
        }),
    },
    {
      name: "record_sets_get",
      description: "Gets a record set.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Get",
      inputSchema: recordSetKeySchema,
      handler: (input) =>
        run(
          recordSetKeySchema,
          input,
          async (parsed): Promise<RecordSet> =>
            client.getRecordSet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              parsed.recordType,
              parsed.relativeRecordSetName
            )
        ),
    },
    {
      name: "record_sets_update",
      description: "Updates a record set within a DNS zone.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Update",
      inputSchema: recordSetUpdateSchema,
      handler: (input) =>
        run(
          recordSetUpdateSchema,
          input,
          async (parsed): Promise<RecordSet> =>
            client.updateRecordSet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              parsed.recordType,
              parsed.relativeRecordSetName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "record_sets_create_or_update",
      description: "Creates or updates a record set within a DNS zone.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_CreateOrUpdate",
      inputSchema: recordSetCreateSchema,
      handler: (input) =>
        run(
          recordSetCreateSchema,
          input,
          async (parsed): Promise<RecordSet> =>
            client.createOrUpdateRecordSet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.zoneName,
              parsed.recordType,
              parsed.relativeRecordSetName,
              parsed.body,
              { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch }
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DnsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DnsClient());
