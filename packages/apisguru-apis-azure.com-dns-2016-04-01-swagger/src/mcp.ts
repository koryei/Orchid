import { z } from "zod";
import {
  DnsClient,
  ApiError,
  type RecordSet,
  type RecordSetListResult,
  type Zone,
  type ZoneDeleteResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-dns-2016-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group (case insensitive).");
const zoneNameSchema = z.string().min(1).describe("The name of the DNS zone, without a terminating dot.");
const recordTypeSchema = z
  .enum(["A", "AAAA", "CNAME", "MX", "NS", "PTR", "SOA", "SRV", "TXT"])
  .describe("The type of the DNS record set.");
const relativeRecordSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the record set, relative to the name of the zone.");
const topSchema = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("The maximum number of items to return (default 100).");
const suffixSchema = z
  .string()
  .optional()
  .describe("Only enumerate record sets whose name ends with .<suffix>.");
const ifMatchSchema = z
  .string()
  .optional()
  .describe("The etag of the resource; prevents overwriting concurrent changes.");
const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe("Set to '*' to allow creation but prevent updating an existing resource.");

const aRecordSchema = z.object({ ipv4Address: z.string().optional() }).strict();
const aaaaRecordSchema = z.object({ ipv6Address: z.string().optional() }).strict();
const cnameRecordSchema = z.object({ cname: z.string().optional() }).strict();
const mxRecordSchema = z
  .object({ exchange: z.string().optional(), preference: z.number().int().optional() })
  .strict();
const nsRecordSchema = z.object({ nsdname: z.string().optional() }).strict();
const ptrRecordSchema = z.object({ ptrdname: z.string().optional() }).strict();
const soaRecordSchema = z
  .object({
    email: z.string().optional(),
    expireTime: z.number().int().optional(),
    host: z.string().optional(),
    minimumTtl: z.number().int().optional(),
    refreshTime: z.number().int().optional(),
    retryTime: z.number().int().optional(),
    serialNumber: z.number().int().optional(),
  })
  .strict();
const srvRecordSchema = z
  .object({
    port: z.number().int().optional(),
    priority: z.number().int().optional(),
    target: z.string().optional(),
    weight: z.number().int().optional(),
  })
  .strict();
const txtRecordSchema = z.object({ value: z.array(z.string()).optional() }).strict();

const recordSetPropertiesSchema = z
  .object({
    AaaaRecords: z.array(aaaaRecordSchema).optional(),
    ARecords: z.array(aRecordSchema).optional(),
    CNAMERecord: cnameRecordSchema.optional(),
    MxRecords: z.array(mxRecordSchema).optional(),
    NsRecords: z.array(nsRecordSchema).optional(),
    PtrRecords: z.array(ptrRecordSchema).optional(),
    SOARecord: soaRecordSchema.optional(),
    SrvRecords: z.array(srvRecordSchema).optional(),
    TTL: z.number().int().optional(),
    TxtRecords: z.array(txtRecordSchema).optional(),
    metadata: z.record(z.string()).optional(),
  })
  .strict();

const recordSetSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: recordSetPropertiesSchema.optional(),
    type: z.string().optional(),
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
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().describe("The geo-location where the resource lives."),
    name: z.string().optional(),
    properties: zonePropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const listZonesSchema = z.object({ subscriptionId: subscriptionIdSchema, top: topSchema }).strict();

const listZonesByGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: topSchema,
  })
  .strict();

const zoneKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, zoneName: zoneNameSchema })
  .strict();

const createZoneSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    body: zoneSchema.describe("Parameters supplied to the CreateOrUpdate operation."),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
  })
  .strict();

const deleteZoneSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const listRecordSetsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    top: topSchema,
    recordSetNameSuffix: suffixSchema,
  })
  .strict();

const listRecordSetsByTypeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    top: topSchema,
    recordSetNameSuffix: suffixSchema,
  })
  .strict();

const recordSetKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    relativeRecordSetName: relativeRecordSetNameSchema,
  })
  .strict();

const writeRecordSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    relativeRecordSetName: relativeRecordSetNameSchema,
    body: recordSetSchema.describe("Parameters supplied to the record set write operation."),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
  })
  .strict();

const deleteRecordSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    zoneName: zoneNameSchema,
    recordType: recordTypeSchema,
    relativeRecordSetName: relativeRecordSetNameSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

const ZONES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones";
const RECORD_SETS = `${ZONES}/{zoneName}/{recordType}/{relativeRecordSetName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DnsClient): readonly McpTool[] {
  return [
    {
      name: "zones_list",
      description: "Lists the DNS zones in all resource groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
      operationId: "Zones_List",
      inputSchema: listZonesSchema,
      handler: (input) =>
        run(listZonesSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.listZones(parsed.subscriptionId, { top: parsed.top })
        ),
    },
    {
      name: "zones_list_by_resource_group",
      description: "Lists the DNS zones within a resource group.",
      method: "GET",
      path: ZONES,
      operationId: "Zones_ListByResourceGroup",
      inputSchema: listZonesByGroupSchema,
      handler: (input) =>
        run(listZonesByGroupSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.listZonesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, { top: parsed.top })
        ),
    },
    {
      name: "zones_get",
      description: "Gets a DNS zone, including its properties but not its record sets.",
      method: "GET",
      path: `${ZONES}/{zoneName}`,
      operationId: "Zones_Get",
      inputSchema: zoneKeySchema,
      handler: (input) =>
        run(zoneKeySchema, input, async (parsed): Promise<Zone> =>
          client.getZone(parsed.subscriptionId, parsed.resourceGroupName, parsed.zoneName)
        ),
    },
    {
      name: "zones_create_or_update",
      description: "Creates or updates a DNS zone without modifying the records inside it.",
      method: "PUT",
      path: `${ZONES}/{zoneName}`,
      operationId: "Zones_CreateOrUpdate",
      inputSchema: createZoneSchema,
      handler: (input) =>
        run(createZoneSchema, input, async (parsed): Promise<Zone> =>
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
      name: "zones_delete",
      description: "Deletes a DNS zone and every DNS record it contains. Cannot be undone.",
      method: "DELETE",
      path: `${ZONES}/{zoneName}`,
      operationId: "Zones_Delete",
      inputSchema: deleteZoneSchema,
      handler: (input) =>
        run(deleteZoneSchema, input, async (parsed): Promise<ZoneDeleteResult | undefined> =>
          client.deleteZone(parsed.subscriptionId, parsed.resourceGroupName, parsed.zoneName, {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "recordsets_list_by_dns_zone",
      description: "Lists all record sets in a DNS zone.",
      method: "GET",
      path: `${ZONES}/{zoneName}/recordsets`,
      operationId: "RecordSets_ListByDnsZone",
      inputSchema: listRecordSetsSchema,
      handler: (input) =>
        run(listRecordSetsSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.listRecordSets(parsed.subscriptionId, parsed.resourceGroupName, parsed.zoneName, {
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "recordsets_list_by_type",
      description: "Lists the record sets of a specified type in a DNS zone.",
      method: "GET",
      path: `${ZONES}/{zoneName}/{recordType}`,
      operationId: "RecordSets_ListByType",
      inputSchema: listRecordSetsByTypeSchema,
      handler: (input) =>
        run(listRecordSetsByTypeSchema, input, async (parsed): Promise<RecordSetListResult> =>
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
      name: "recordsets_get",
      description: "Gets a record set from a DNS zone.",
      method: "GET",
      path: RECORD_SETS,
      operationId: "RecordSets_Get",
      inputSchema: recordSetKeySchema,
      handler: (input) =>
        run(recordSetKeySchema, input, async (parsed): Promise<RecordSet> =>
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
      name: "recordsets_create_or_update",
      description: "Creates or updates a record set within a DNS zone.",
      method: "PUT",
      path: RECORD_SETS,
      operationId: "RecordSets_CreateOrUpdate",
      inputSchema: writeRecordSetSchema,
      handler: (input) =>
        run(writeRecordSetSchema, input, async (parsed): Promise<RecordSet> =>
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
    {
      name: "recordsets_update",
      description: "Updates a record set within a DNS zone.",
      method: "PATCH",
      path: RECORD_SETS,
      operationId: "RecordSets_Update",
      inputSchema: writeRecordSetSchema,
      handler: (input) =>
        run(writeRecordSetSchema, input, async (parsed): Promise<RecordSet> =>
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
      name: "recordsets_delete",
      description: "Deletes a record set from a DNS zone. Cannot be undone.",
      method: "DELETE",
      path: RECORD_SETS,
      operationId: "RecordSets_Delete",
      inputSchema: deleteRecordSetSchema,
      handler: (input) =>
        run(deleteRecordSetSchema, input, async (parsed): Promise<null> => {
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
