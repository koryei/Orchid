import { z } from "zod";
import {
  ApiError,
  AzureDnsClient,
  RECORD_TYPES,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-dns-2015-05-04-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group (case insensitive)");
const zoneName = z.string().min(1).describe("The name of the zone without a terminating dot");
const recordType = z.enum(RECORD_TYPES).describe("The type of DNS record");
const relativeRecordSetName = z
  .string()
  .min(1)
  .describe("The name of the RecordSet, relative to the name of the zone");
const apiVersion = z.string().min(1).optional().describe("The API version to use for this operation");
const top = z
  .string()
  .min(1)
  .optional()
  .describe("Query parameters; omit to return the default page size");
const filter = z.string().min(1).optional().describe("The filter to apply on the operation");
const ifMatch = z.string().min(1).optional().describe("Defines the If-Match ETag condition");
const ifNoneMatch = z
  .string()
  .min(1)
  .optional()
  .describe("Defines the If-None-Match condition; '*' forces Create-If-Not-Exist");

const zoneBody = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("The ETag of the zone"),
    properties: z
      .object({
        maxNumberOfRecordSets: z.number().optional(),
        numberOfRecordSets: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The DNS zone payload");

const recordSetBody = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("The ETag of the RecordSet"),
    properties: z
      .object({
        TTL: z.number().optional().describe("The TTL of the records in the RecordSet"),
        ARecords: z.array(z.object({ ipv4Address: z.string().optional() }).strict()).optional(),
        AAAARecords: z.array(z.object({ ipv6Address: z.string().optional() }).strict()).optional(),
        CNAMERecord: z.object({ cname: z.string().optional() }).strict().optional(),
        MXRecords: z
          .array(z.object({ exchange: z.string().optional(), preference: z.number().optional() }).strict())
          .optional(),
        NSRecords: z.array(z.object({ nsdname: z.string().optional() }).strict()).optional(),
        PTRRecords: z.array(z.object({ ptrdname: z.string().optional() }).strict()).optional(),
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
          .strict()
          .optional(),
        SRVRecords: z
          .array(
            z
              .object({
                port: z.number().optional(),
                priority: z.number().optional(),
                target: z.string().optional(),
                weight: z.number().optional(),
              })
              .strict()
          )
          .optional(),
        TXTRecords: z.array(z.object({ value: z.array(z.string()).optional() }).strict()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The DNS RecordSet payload");

const listSubscriptionSchema = z.object({ subscriptionId, top, filter, apiVersion }).strict();
const listResourceGroupSchema = z
  .object({ subscriptionId, resourceGroupName, top, filter, apiVersion })
  .strict();
const getZoneSchema = z.object({ subscriptionId, resourceGroupName, zoneName, apiVersion }).strict();
const deleteZoneSchema = z
  .object({ subscriptionId, resourceGroupName, zoneName, apiVersion, ifMatch })
  .strict();
const putZoneSchema = z
  .object({ subscriptionId, resourceGroupName, zoneName, apiVersion, ifMatch, ifNoneMatch, body: zoneBody })
  .strict();
const listRecordSetsSchema = z
  .object({ subscriptionId, resourceGroupName, zoneName, top, filter, apiVersion })
  .strict();
const listRecordSetsByTypeSchema = z
  .object({ subscriptionId, resourceGroupName, zoneName, recordType, top, filter, apiVersion })
  .strict();
const getRecordSetSchema = z
  .object({ subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName, apiVersion })
  .strict();
const deleteRecordSetSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    zoneName,
    recordType,
    relativeRecordSetName,
    apiVersion,
    ifMatch,
  })
  .strict();
const putRecordSetSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    zoneName,
    recordType,
    relativeRecordSetName,
    apiVersion,
    ifMatch,
    ifNoneMatch,
    body: recordSetBody,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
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
export function createMcpTools(client: AzureDnsClient): readonly McpTool[] {
  return [
    {
      name: "zones_list_zones_in_subscription",
      description: "Lists the DNS zones within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
      operationId: "Zones_ListZonesInSubscription",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.listZonesInSubscription({
            subscriptionId: parsed.subscriptionId,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "zones_list_zones_in_resource_group",
      description: "Lists the DNS zones within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones",
      operationId: "Zones_ListZonesInResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed): Promise<ZoneListResult> =>
          client.listZonesInResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "zones_get",
      description: "Gets a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
      operationId: "Zones_Get",
      inputSchema: getZoneSchema,
      handler: (input) =>
        run(getZoneSchema, input, async (parsed): Promise<Zone> =>
          client.getZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "zones_create_or_update",
      description: "Creates or updates a DNS zone within a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
      operationId: "Zones_CreateOrUpdate",
      inputSchema: putZoneSchema,
      handler: (input) =>
        run(putZoneSchema, input, async (parsed): Promise<Zone> =>
          client.createOrUpdateZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "zones_delete",
      description: "Removes a DNS zone from a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
      operationId: "Zones_Delete",
      inputSchema: deleteZoneSchema,
      handler: (input) =>
        run(deleteZoneSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteZone({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true };
        }),
    },
    {
      name: "record_sets_list_all",
      description: "Lists all RecordSets in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/recordsets",
      operationId: "RecordSets_ListAll",
      inputSchema: listRecordSetsSchema,
      handler: (input) =>
        run(listRecordSetsSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.listRecordSets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "record_sets_list",
      description: "Lists the RecordSets of a specified type in a DNS zone.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}",
      operationId: "RecordSets_List",
      inputSchema: listRecordSetsByTypeSchema,
      handler: (input) =>
        run(listRecordSetsByTypeSchema, input, async (parsed): Promise<RecordSetListResult> =>
          client.listRecordSetsByType({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            top: parsed.top,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "record_sets_get",
      description: "Gets a RecordSet.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Get",
      inputSchema: getRecordSetSchema,
      handler: (input) =>
        run(getRecordSetSchema, input, async (parsed): Promise<RecordSet> =>
          client.getRecordSet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "record_sets_create_or_update",
      description: "Creates or updates a RecordSet within a DNS zone.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_CreateOrUpdate",
      inputSchema: putRecordSetSchema,
      handler: (input) =>
        run(putRecordSetSchema, input, async (parsed): Promise<RecordSet> =>
          client.createOrUpdateRecordSet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "record_sets_delete",
      description: "Removes a RecordSet from a DNS zone.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
      operationId: "RecordSets_Delete",
      inputSchema: deleteRecordSetSchema,
      handler: (input) =>
        run(deleteRecordSetSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteRecordSet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            zoneName: parsed.zoneName,
            recordType: parsed.recordType as RecordType,
            relativeRecordSetName: parsed.relativeRecordSetName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true };
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AzureDnsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AzureDnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AzureDnsClient());

export type { ClientOptions };
