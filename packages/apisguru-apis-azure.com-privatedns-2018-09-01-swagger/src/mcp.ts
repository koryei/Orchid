import { z } from "zod";
import {
  ApiError,
  PrivateDnsClient,
  type PrivateZone,
  type PrivateZoneListResult,
  type RecordSet,
  type RecordSetListResult,
  type VirtualNetworkLink,
  type VirtualNetworkLinkListResult,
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

/** Semantic MCP server exposing every operation of the Azure Private DNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-privatedns-2018-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const ZONES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateDnsZones";
const ZONE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones";
const ZONE = `${ZONE_BASE}/{privateZoneName}`;
const LINKS = `${ZONE}/virtualNetworkLinks`;
const LINK = `${LINKS}/{virtualNetworkLinkName}`;
const ALL_RECORD_SETS = `${ZONE}/ALL`;
const RECORD_SETS = `${ZONE}/{recordType}`;
const RECORD_SET = `${RECORD_SETS}/{relativeRecordSetName}`;

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const privateZoneNameSchema = z.string().min(1).describe("The name of the Private DNS zone, without a trailing dot.");
const virtualNetworkLinkNameSchema = z.string().min(1).describe("The name of the virtual network link.");
const relativeRecordSetNameSchema = z
  .string()
  .min(1)
  .describe('The record set name relative to the zone, for example "recordA" or "@" for the apex.');
const recordTypeSchema = z
  .enum(["A", "AAAA", "CNAME", "MX", "PTR", "SOA", "SRV", "TXT"])
  .describe("The DNS record type of the record set.");
const topSchema = z.number().int().min(1).optional().describe("The maximum number of entries to return.");
const recordSetNameSuffixSchema = z
  .string()
  .optional()
  .describe("Only return record sets whose name ends with .<recordsetnamesuffix>.");
const ifMatchSchema = z
  .string()
  .optional()
  .describe("The ETag of the resource; omit to always act on the current resource.");
const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe('Set to "*" to allow creation but prevent updating an existing resource.');

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const provisioningStateSchema = z
  .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
  .optional()
  .describe("The provisioning state of the resource.");

const privateZonePropertiesSchema = z
  .object({
    maxNumberOfRecordSets: z.number().optional(),
    maxNumberOfVirtualNetworkLinks: z.number().optional(),
    maxNumberOfVirtualNetworkLinksWithRegistration: z.number().optional(),
    numberOfRecordSets: z.number().optional(),
    numberOfVirtualNetworkLinks: z.number().optional(),
    numberOfVirtualNetworkLinksWithRegistration: z.number().optional(),
    provisioningState: provisioningStateSchema,
  })
  .strict();

const privateZoneSchema: z.ZodType<PrivateZone> = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    name: z.string().optional().describe("The resource name."),
    type: z.string().optional().describe("The resource type."),
    location: z.string().optional().describe("The Azure region of the resource."),
    tags: tagsSchema,
    etag: z.string().optional().describe("The ETag of the zone."),
    properties: privateZonePropertiesSchema.optional().describe("The zone properties."),
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const virtualNetworkLinkPropertiesSchema = z
  .object({
    provisioningState: provisioningStateSchema,
    registrationEnabled: z.boolean().optional().describe("Is auto-registration enabled?"),
    virtualNetwork: subResourceSchema.optional().describe("The linked virtual network."),
    virtualNetworkLinkState: z.enum(["InProgress", "Completed"]).optional(),
  })
  .strict();

const virtualNetworkLinkSchema: z.ZodType<VirtualNetworkLink> = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    name: z.string().optional().describe("The resource name."),
    type: z.string().optional().describe("The resource type."),
    location: z.string().optional().describe("The Azure region of the resource."),
    tags: tagsSchema,
    etag: z.string().optional().describe("The ETag of the virtual network link."),
    properties: virtualNetworkLinkPropertiesSchema.optional().describe("The link properties."),
  })
  .strict();

const aRecordSchema = z.object({ ipv4Address: z.string().optional() }).strict();
const aaaaRecordSchema = z.object({ ipv6Address: z.string().optional() }).strict();
const cnameRecordSchema = z.object({ cname: z.string().optional() }).strict();
const mxRecordSchema = z.object({ exchange: z.string().optional(), preference: z.number().optional() }).strict();
const ptrRecordSchema = z.object({ ptrdname: z.string().optional() }).strict();
const soaRecordSchema = z
  .object({
    email: z.string().optional(),
    expireTime: z.number().optional(),
    host: z.string().optional(),
    minimumTtl: z.number().optional(),
    refreshTime: z.number().optional(),
    retryTime: z.number().optional(),
    serialNumber: z.number().optional(),
  })
  .strict();
const srvRecordSchema = z
  .object({
    port: z.number().optional(),
    priority: z.number().optional(),
    target: z.string().optional(),
    weight: z.number().optional(),
  })
  .strict();
const txtRecordSchema = z.object({ value: z.array(z.string()).optional() }).strict();

const recordSetPropertiesSchema = z
  .object({
    aRecords: z.array(aRecordSchema).optional(),
    aaaaRecords: z.array(aaaaRecordSchema).optional(),
    cnameRecord: cnameRecordSchema.optional(),
    fqdn: z.string().optional(),
    isAutoRegistered: z.boolean().optional(),
    metadata: z.record(z.string()).optional(),
    mxRecords: z.array(mxRecordSchema).optional(),
    ptrRecords: z.array(ptrRecordSchema).optional(),
    soaRecord: soaRecordSchema.optional(),
    srvRecords: z.array(srvRecordSchema).optional(),
    ttl: z.number().optional(),
    txtRecords: z.array(txtRecordSchema).optional(),
  })
  .strict();

const recordSetSchema: z.ZodType<RecordSet> = z
  .object({
    id: z.string().optional().describe("The record set ID."),
    name: z.string().optional().describe("The record set name."),
    type: z.string().optional().describe("The record set type."),
    etag: z.string().optional().describe("The ETag of the record set."),
    properties: recordSetPropertiesSchema.optional().describe("The record set properties."),
  })
  .strict();

const subscriptionTopSchema = z.object({ subscriptionId: subscriptionIdSchema, top: topSchema }).strict();

const resourceGroupTopSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, top: topSchema })
  .strict();

const zoneSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    privateZoneName: privateZoneNameSchema,
  })
  .strict();

const zoneTopSchema = zoneSchema.extend({ top: topSchema }).strict();

const recordSetListSchema = zoneSchema
  .extend({ top: topSchema, recordSetNameSuffix: recordSetNameSuffixSchema })
  .strict();

const zoneDeleteSchema = zoneSchema.extend({ ifMatch: ifMatchSchema }).strict();

const zoneWriteSchema = zoneSchema
  .extend({ body: privateZoneSchema.describe("The Private DNS zone parameters."), ifMatch: ifMatchSchema })
  .strict();

const zoneCreateSchema = zoneSchema
  .extend({
    body: privateZoneSchema.describe("The Private DNS zone parameters."),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
  })
  .strict();

const linkKeySchema = zoneSchema.extend({ virtualNetworkLinkName: virtualNetworkLinkNameSchema }).strict();

const linkDeleteSchema = linkKeySchema.extend({ ifMatch: ifMatchSchema }).strict();

const linkWriteSchema = linkKeySchema
  .extend({
    body: virtualNetworkLinkSchema.describe("The virtual network link parameters."),
    ifMatch: ifMatchSchema,
  })
  .strict();

const linkCreateSchema = linkKeySchema
  .extend({
    body: virtualNetworkLinkSchema.describe("The virtual network link parameters."),
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
  })
  .strict();

const recordTypeListSchema = zoneSchema
  .extend({ recordType: recordTypeSchema, top: topSchema, recordSetNameSuffix: recordSetNameSuffixSchema })
  .strict();

const recordSetKeySchema = zoneSchema
  .extend({ recordType: recordTypeSchema, relativeRecordSetName: relativeRecordSetNameSchema })
  .strict();

const recordSetDeleteSchema = recordSetKeySchema.extend({ ifMatch: ifMatchSchema }).strict();

const recordSetWriteSchema = recordSetKeySchema
  .extend({ body: recordSetSchema.describe("The record set parameters."), ifMatch: ifMatchSchema })
  .strict();

const recordSetCreateSchema = recordSetKeySchema
  .extend({
    body: recordSetSchema.describe("The record set parameters."),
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
export function createMcpTools(client: PrivateDnsClient): readonly McpTool[] {
  return [
    {
      name: "private_zones_list",
      description: "Lists the Private DNS zones in all resource groups in a subscription.",
      method: "GET",
      path: ZONES,
      operationId: "PrivateZones_List",
      inputSchema: subscriptionTopSchema,
      handler: (input) =>
        run(
          subscriptionTopSchema,
          input,
          async (parsed): Promise<PrivateZoneListResult> =>
            client.listPrivateZones(parsed.subscriptionId, { top: parsed.top })
        ),
    },
    {
      name: "private_zones_list_by_resource_group",
      description: "Lists the Private DNS zones within a resource group.",
      method: "GET",
      path: ZONE_BASE,
      operationId: "PrivateZones_ListByResourceGroup",
      inputSchema: resourceGroupTopSchema,
      handler: (input) =>
        run(
          resourceGroupTopSchema,
          input,
          async (parsed): Promise<PrivateZoneListResult> =>
            client.listPrivateZonesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              top: parsed.top,
            })
        ),
    },
    {
      name: "private_zones_delete",
      description: "Deletes a Private DNS zone together with all of its DNS records.",
      method: "DELETE",
      path: ZONE,
      operationId: "PrivateZones_Delete",
      inputSchema: zoneDeleteSchema,
      handler: (input) =>
        run(zoneDeleteSchema, input, async (parsed): Promise<null> => {
          await client.deletePrivateZone(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.privateZoneName,
            { ifMatch: parsed.ifMatch }
          );
          return null;
        }),
    },
    {
      name: "private_zones_get",
      description: "Gets a Private DNS zone, its properties but not its links or record sets.",
      method: "GET",
      path: ZONE,
      operationId: "PrivateZones_Get",
      inputSchema: zoneSchema,
      handler: (input) =>
        run(
          zoneSchema,
          input,
          async (parsed): Promise<PrivateZone> =>
            client.getPrivateZone(parsed.subscriptionId, parsed.resourceGroupName, parsed.privateZoneName)
        ),
    },
    {
      name: "private_zones_update",
      description: "Updates a Private DNS zone without modifying links or DNS records.",
      method: "PATCH",
      path: ZONE,
      operationId: "PrivateZones_Update",
      inputSchema: zoneWriteSchema,
      handler: (input) =>
        run(
          zoneWriteSchema,
          input,
          async (parsed): Promise<PrivateZone> =>
            client.updatePrivateZone(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "private_zones_create_or_update",
      description: "Creates or updates a Private DNS zone.",
      method: "PUT",
      path: ZONE,
      operationId: "PrivateZones_CreateOrUpdate",
      inputSchema: zoneCreateSchema,
      handler: (input) =>
        run(
          zoneCreateSchema,
          input,
          async (parsed): Promise<PrivateZone> =>
            client.createOrUpdatePrivateZone(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.body,
              { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch }
            )
        ),
    },
    {
      name: "record_sets_list",
      description: "Lists all record sets in a Private DNS zone.",
      method: "GET",
      path: ALL_RECORD_SETS,
      operationId: "RecordSets_List",
      inputSchema: recordSetListSchema,
      handler: (input) =>
        run(
          recordSetListSchema,
          input,
          async (parsed): Promise<RecordSetListResult> =>
            client.listRecordSets(parsed.subscriptionId, parsed.resourceGroupName, parsed.privateZoneName, {
              top: parsed.top,
              recordSetNameSuffix: parsed.recordSetNameSuffix,
            })
        ),
    },
    {
      name: "virtual_network_links_list",
      description: "Lists the virtual network links to the specified Private DNS zone.",
      method: "GET",
      path: LINKS,
      operationId: "VirtualNetworkLinks_List",
      inputSchema: zoneTopSchema,
      handler: (input) =>
        run(
          zoneTopSchema,
          input,
          async (parsed): Promise<VirtualNetworkLinkListResult> =>
            client.listVirtualNetworkLinks(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              { top: parsed.top }
            )
        ),
    },
    {
      name: "virtual_network_links_delete",
      description: "Deletes a virtual network link to the specified Private DNS zone.",
      method: "DELETE",
      path: LINK,
      operationId: "VirtualNetworkLinks_Delete",
      inputSchema: linkDeleteSchema,
      handler: (input) =>
        run(linkDeleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetworkLink(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.privateZoneName,
            parsed.virtualNetworkLinkName,
            { ifMatch: parsed.ifMatch }
          );
          return null;
        }),
    },
    {
      name: "virtual_network_links_get",
      description: "Gets a virtual network link to the specified Private DNS zone.",
      method: "GET",
      path: LINK,
      operationId: "VirtualNetworkLinks_Get",
      inputSchema: linkKeySchema,
      handler: (input) =>
        run(
          linkKeySchema,
          input,
          async (parsed): Promise<VirtualNetworkLink> =>
            client.getVirtualNetworkLink(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.virtualNetworkLinkName
            )
        ),
    },
    {
      name: "virtual_network_links_update",
      description: "Updates a virtual network link to the specified Private DNS zone.",
      method: "PATCH",
      path: LINK,
      operationId: "VirtualNetworkLinks_Update",
      inputSchema: linkWriteSchema,
      handler: (input) =>
        run(
          linkWriteSchema,
          input,
          async (parsed): Promise<VirtualNetworkLink> =>
            client.updateVirtualNetworkLink(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.virtualNetworkLinkName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "virtual_network_links_create_or_update",
      description: "Creates or updates a virtual network link to the specified Private DNS zone.",
      method: "PUT",
      path: LINK,
      operationId: "VirtualNetworkLinks_CreateOrUpdate",
      inputSchema: linkCreateSchema,
      handler: (input) =>
        run(
          linkCreateSchema,
          input,
          async (parsed): Promise<VirtualNetworkLink> =>
            client.createOrUpdateVirtualNetworkLink(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.virtualNetworkLinkName,
              parsed.body,
              { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch }
            )
        ),
    },
    {
      name: "record_sets_list_by_type",
      description: "Lists the record sets of a specified type in a Private DNS zone.",
      method: "GET",
      path: RECORD_SETS,
      operationId: "RecordSets_ListByType",
      inputSchema: recordTypeListSchema,
      handler: (input) =>
        run(
          recordTypeListSchema,
          input,
          async (parsed): Promise<RecordSetListResult> =>
            client.listRecordSetsByType(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.recordType,
              { top: parsed.top, recordSetNameSuffix: parsed.recordSetNameSuffix }
            )
        ),
    },
    {
      name: "record_sets_delete",
      description: "Deletes a record set from a Private DNS zone.",
      method: "DELETE",
      path: RECORD_SET,
      operationId: "RecordSets_Delete",
      inputSchema: recordSetDeleteSchema,
      handler: (input) =>
        run(recordSetDeleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteRecordSet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.privateZoneName,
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
      path: RECORD_SET,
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
              parsed.privateZoneName,
              parsed.recordType,
              parsed.relativeRecordSetName
            )
        ),
    },
    {
      name: "record_sets_update",
      description: "Updates a record set within a Private DNS zone.",
      method: "PATCH",
      path: RECORD_SET,
      operationId: "RecordSets_Update",
      inputSchema: recordSetWriteSchema,
      handler: (input) =>
        run(
          recordSetWriteSchema,
          input,
          async (parsed): Promise<RecordSet> =>
            client.updateRecordSet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.privateZoneName,
              parsed.recordType,
              parsed.relativeRecordSetName,
              parsed.body,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "record_sets_create_or_update",
      description: "Creates or updates a record set within a Private DNS zone.",
      method: "PUT",
      path: RECORD_SET,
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
              parsed.privateZoneName,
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
export function createMcpServer(client: PrivateDnsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PrivateDnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PrivateDnsClient());
