import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RecordSet,
  type RecordSetListResult,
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

/** Semantic MCP server exposing every operation of the Azure DNS service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-dns-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ZONES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones";
const RESOURCE_GROUP_ZONES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones";
const ZONE_PATH = `${RESOURCE_GROUP_ZONES_PATH}/{zoneName}`;
const ZONE_ALL_PATH = `${ZONE_PATH}/all`;
const ZONE_RECORDSETS_PATH = `${ZONE_PATH}/recordsets`;
const ZONE_TYPE_PATH = `${ZONE_PATH}/{recordType}`;
const RECORD_SET_PATH = `${ZONE_TYPE_PATH}/{relativeRecordSetName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2018-03-01-preview");

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");

const zoneNameSchema = z.string().describe("The name of the DNS zone (without a terminating dot)");

const recordTypeSchema = z
  .enum(["A", "AAAA", "CAA", "CNAME", "MX", "NS", "PTR", "SOA", "SRV", "TXT"])
  .describe("The type of DNS record in this record set");

const relativeRecordSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the record set, relative to the name of the zone");

const topSchema = z
  .number()
  .int()
  .optional()
  .describe("The maximum number of entries to return. If not specified, returns up to 100 entries.");

const recordSetNameSuffixSchema = z
  .string()
  .optional()
  .describe(
    "The suffix label of the record set name used to filter the record set enumerations. " +
      "Only records that end with .<recordSetNameSuffix> are returned."
  );

const ifMatchSchema = z
  .string()
  .optional()
  .describe(
    "The etag of the resource. Omit this value to always overwrite the current resource. " +
      "Specify the last-seen etag value to prevent accidentally overwriting concurrent changes."
  );

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe(
    "Set to '*' to allow a new resource to be created, but to prevent updating an existing resource. " +
      "Other values will be ignored."
  );

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const zonePropertiesSchema = z
  .object({
    maxNumberOfRecordSets: z.number().int().optional(),
    nameServers: z.array(z.string()).optional(),
    numberOfRecordSets: z.number().int().optional(),
    registrationVirtualNetworks: z.array(subResourceSchema).optional(),
    resolutionVirtualNetworks: z.array(subResourceSchema).optional(),
    zoneType: z.enum(["Public", "Private"]).optional(),
  })
  .strict();

const zoneSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().describe("The geo-location where the resource lives"),
    name: z.string().optional(),
    properties: zonePropertiesSchema.optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const zoneUpdateSchema = z.object({ tags: tagsSchema.optional() }).strict();

const aRecordSchema = z.object({ ipv4Address: z.string().optional() }).strict();
const aaaaRecordSchema = z.object({ ipv6Address: z.string().optional() }).strict();
const caaRecordSchema = z
  .object({ flags: z.number().int().optional(), tag: z.string().optional(), value: z.string().optional() })
  .strict();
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
    minimumTTL: z.number().int().optional(),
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
    AAAARecords: z.array(aaaaRecordSchema).optional(),
    ARecords: z.array(aRecordSchema).optional(),
    CNAMERecord: cnameRecordSchema.optional(),
    MXRecords: z.array(mxRecordSchema).optional(),
    NSRecords: z.array(nsRecordSchema).optional(),
    PTRRecords: z.array(ptrRecordSchema).optional(),
    SOARecord: soaRecordSchema.optional(),
    SRVRecords: z.array(srvRecordSchema).optional(),
    TTL: z.number().int().optional(),
    TXTRecords: z.array(txtRecordSchema).optional(),
    caaRecords: z.array(caaRecordSchema).optional(),
    fqdn: z.string().optional(),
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

const subscriptionScopeShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupScopeShape = {
  ...subscriptionScopeShape,
  resourceGroupName: resourceGroupNameSchema,
};

const zoneScopeShape = {
  ...resourceGroupScopeShape,
  zoneName: zoneNameSchema,
};

const listShape = {
  top: topSchema,
  recordSetNameSuffix: recordSetNameSuffixSchema,
};

const recordTypeScopeShape = {
  ...zoneScopeShape,
  recordType: recordTypeSchema,
};

const recordSetScopeShape = {
  ...recordTypeScopeShape,
  relativeRecordSetName: relativeRecordSetNameSchema,
};

const zonesListSchema = z.object({ ...subscriptionScopeShape, ...listShape }).strict();
const zonesListByResourceGroupSchema = z.object({ ...resourceGroupScopeShape, ...listShape }).strict();
const zonesGetSchema = z.object({ ...zoneScopeShape }).strict();
const zonesCreateOrUpdateSchema = z
  .object({
    ...zoneScopeShape,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: zoneSchema.describe("Parameters supplied to the CreateOrUpdate operation."),
  })
  .strict();
const zonesUpdateSchema = z
  .object({
    ...zoneScopeShape,
    ifMatch: ifMatchSchema,
    body: zoneUpdateSchema.describe("Parameters supplied to the Update operation."),
  })
  .strict();
const zonesDeleteSchema = z.object({ ...zoneScopeShape, ifMatch: ifMatchSchema }).strict();
const recordSetsListSchema = z.object({ ...zoneScopeShape, ...listShape }).strict();
const recordSetsListByTypeSchema = z.object({ ...recordTypeScopeShape, ...listShape }).strict();
const recordSetsGetSchema = z.object({ ...recordSetScopeShape }).strict();
const recordSetsCreateOrUpdateSchema = z
  .object({
    ...recordSetScopeShape,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: recordSetSchema.describe("Parameters supplied to the CreateOrUpdate operation."),
  })
  .strict();
const recordSetsUpdateSchema = z
  .object({
    ...recordSetScopeShape,
    ifMatch: ifMatchSchema,
    body: recordSetSchema.describe("Parameters supplied to the Update operation."),
  })
  .strict();
const recordSetsDeleteSchema = z.object({ ...recordSetScopeShape, ifMatch: ifMatchSchema }).strict();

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
      description: `Lists the DNS zones in all resource groups in a subscription from GET ${SUBSCRIPTION_ZONES_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_ZONES_PATH,
      operationId: "Zones_List",
      inputSchema: zonesListSchema,
      handler: (input) =>
        run(zonesListSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.zonesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "zones_list_by_resource_group",
      description: `Lists the DNS zones within a resource group from GET ${RESOURCE_GROUP_ZONES_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_ZONES_PATH,
      operationId: "Zones_ListByResourceGroup",
      inputSchema: zonesListByResourceGroupSchema,
      handler: (input) =>
        run(zonesListByResourceGroupSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.zonesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "zones_get",
      description: `Gets a DNS zone, retrieving the zone properties but not the record sets from GET ${ZONE_PATH}.`,
      method: "GET",
      path: ZONE_PATH,
      operationId: "Zones_Get",
      inputSchema: zonesGetSchema,
      handler: (input) =>
        run(zonesGetSchema, input, async (parsed): Promise<Zone> =>
          client.zonesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "zones_create_or_update",
      description:
        `Creates or updates a DNS zone without modifying DNS records within the zone from PUT ${ZONE_PATH}.`,
      method: "PUT",
      path: ZONE_PATH,
      operationId: "Zones_CreateOrUpdate",
      inputSchema: zonesCreateOrUpdateSchema,
      handler: (input) =>
        run(zonesCreateOrUpdateSchema, input, async (parsed): Promise<Zone> =>
          client.zonesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              zoneName: parsed.zoneName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "zones_update",
      description: `Updates a DNS zone without modifying DNS records within the zone from PATCH ${ZONE_PATH}.`,
      method: "PATCH",
      path: ZONE_PATH,
      operationId: "Zones_Update",
      inputSchema: zonesUpdateSchema,
      handler: (input) =>
        run(zonesUpdateSchema, input, async (parsed): Promise<Zone> =>
          client.zonesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              zoneName: parsed.zoneName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "zones_delete",
      description: `Deletes a DNS zone and all DNS records in it from DELETE ${ZONE_PATH}. This cannot be undone.`,
      method: "DELETE",
      path: ZONE_PATH,
      operationId: "Zones_Delete",
      inputSchema: zonesDeleteSchema,
      handler: (input) =>
        run(zonesDeleteSchema, input, async (parsed): Promise<void> =>
          client.zonesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "record_sets_list_all_by_dns_zone",
      description: `Lists all record sets in a DNS zone from GET ${ZONE_ALL_PATH}.`,
      method: "GET",
      path: ZONE_ALL_PATH,
      operationId: "RecordSets_ListAllByDnsZone",
      inputSchema: recordSetsListSchema,
      handler: (input) =>
        run(recordSetsListSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.recordSetsListAllByDnsZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "record_sets_list_by_dns_zone",
      description: `Lists all record sets in a DNS zone from GET ${ZONE_RECORDSETS_PATH}.`,
      method: "GET",
      path: ZONE_RECORDSETS_PATH,
      operationId: "RecordSets_ListByDnsZone",
      inputSchema: recordSetsListSchema,
      handler: (input) =>
        run(recordSetsListSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.recordSetsListByDnsZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            recordSetNameSuffix: parsed.recordSetNameSuffix,
          })
        ),
    },
    {
      name: "record_sets_list_by_type",
      description: `Lists the record sets of a specified type in a DNS zone from GET ${ZONE_TYPE_PATH}.`,
      method: "GET",
      path: ZONE_TYPE_PATH,
      operationId: "RecordSets_ListByType",
      inputSchema: recordSetsListByTypeSchema,
      handler: (input) =>
        run(recordSetsListByTypeSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.recordSetsListByType({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType,
            apiVersion: parsed.apiVersion,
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
      inputSchema: recordSetsGetSchema,
      handler: (input) =>
        run(recordSetsGetSchema, input, async (parsed): Promise<RecordSet> =>
          client.recordSetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "record_sets_create_or_update",
      description: `Creates or updates a record set within a DNS zone from PUT ${RECORD_SET_PATH}.`,
      method: "PUT",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_CreateOrUpdate",
      inputSchema: recordSetsCreateOrUpdateSchema,
      handler: (input) =>
        run(recordSetsCreateOrUpdateSchema, input, async (parsed): Promise<RecordSet> =>
          client.recordSetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              zoneName: parsed.zoneName,
              recordType: parsed.recordType,
              relativeRecordSetName: parsed.relativeRecordSetName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "record_sets_update",
      description: `Updates a record set within a DNS zone from PATCH ${RECORD_SET_PATH}.`,
      method: "PATCH",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_Update",
      inputSchema: recordSetsUpdateSchema,
      handler: (input) =>
        run(recordSetsUpdateSchema, input, async (parsed): Promise<RecordSet> =>
          client.recordSetsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              zoneName: parsed.zoneName,
              recordType: parsed.recordType,
              relativeRecordSetName: parsed.relativeRecordSetName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "record_sets_delete",
      description: `Deletes a record set from a DNS zone from DELETE ${RECORD_SET_PATH}. This cannot be undone.`,
      method: "DELETE",
      path: RECORD_SET_PATH,
      operationId: "RecordSets_Delete",
      inputSchema: recordSetsDeleteSchema,
      handler: (input) =>
        run(recordSetsDeleteSchema, input, async (parsed): Promise<void> =>
          client.recordSetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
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
