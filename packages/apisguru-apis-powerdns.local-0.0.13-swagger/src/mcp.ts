import { z } from "zod";
import {
  ApiError,
  PowerDnsClient,
  type ClientOptions,
  type Cryptokey,
  type Metadata,
  type TSIGKey,
  type Zone,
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

/** Semantic MCP server exposing every operation of the PowerDNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-powerdns.local-0.0.13-swagger";
const SERVER_VERSION = "0.0.13";

const serverId = z.string().min(1).describe("The id of the server, usually 'localhost'");
const zoneId = z.string().min(1).describe("Opaque zone id assigned by the server");
const tsigkeyId = z.string().min(1).describe("The id of the TSIG key");
const cryptokeyId = z.string().min(1).describe("The id value of the Cryptokey");
const metadataKind = z.string().min(1).describe("The kind of metadata, e.g. 'ALLOW-AXFR-FROM'");
const rrsetsFlag = z.boolean().optional().describe("Whether to include the 'rrsets' in the Zone object");

const recordSchema = z
  .object({
    content: z.string().describe("The content of this record"),
    disabled: z.boolean().optional().describe("Whether or not this record is disabled"),
  })
  .strict();

const commentSchema = z
  .object({
    account: z.string().optional(),
    content: z.string().optional(),
    modified_at: z.number().int().optional(),
  })
  .strict();

const rrsetSchema = z
  .object({
    name: z.string().min(1),
    type: z.string().min(1),
    ttl: z.number().int(),
    changetype: z.string().min(1).describe("REPLACE or DELETE"),
    records: z.array(recordSchema),
    comments: z.array(commentSchema).optional(),
  })
  .strict();

const zoneSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    url: z.string().optional(),
    kind: z.enum(["Native", "Master", "Slave"]).optional(),
    account: z.string().optional(),
    api_rectify: z.boolean().optional(),
    dnssec: z.boolean().optional(),
    edited_serial: z.number().int().optional(),
    master_tsig_key_ids: z.array(z.string()).optional(),
    slave_tsig_key_ids: z.array(z.string()).optional(),
    masters: z.array(z.string()).optional(),
    nameservers: z.array(z.string()).optional(),
    notified_serial: z.number().int().optional(),
    nsec3narrow: z.boolean().optional(),
    nsec3param: z.string().optional(),
    presigned: z.boolean().optional(),
    rrsets: z.array(rrsetSchema).optional(),
    serial: z.number().int().optional(),
    soa_edit: z.string().optional(),
    soa_edit_api: z.string().optional(),
    zone: z.string().optional(),
  })
  .strict();

const cryptokeySchema = z
  .object({
    id: z.number().int().optional(),
    type: z.string().optional(),
    active: z.boolean().optional(),
    algorithm: z.string().optional(),
    bits: z.number().int().optional(),
    dnskey: z.string().optional(),
    ds: z.array(z.string()).optional(),
    keytype: z.enum(["ksk", "zsk", "csk"]).optional(),
    privatekey: z.string().optional(),
    published: z.boolean().optional(),
  })
  .strict();

const metadataSchema = z
  .object({
    kind: z.string().optional().describe("Name of the metadata"),
    metadata: z.array(z.string()).optional().describe("All values for this metadata kind"),
  })
  .strict();

const tsigKeySchema = z
  .object({
    algorithm: z.string().optional().describe("The algorithm of the TSIG key"),
    id: z.string().optional().describe("The ID for this key, used in the TSIGkey URL endpoint"),
    key: z.string().optional().describe("The Base64 encoded secret key"),
    name: z.string().optional().describe("The name of the key"),
    type: z.string().optional().describe("Set to 'TSIGKey'"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

function withServer<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape & { server_id: typeof serverId }> {
  return z.object({ server_id: serverId, ...shape }).strict();
}

function withZone<Shape extends z.ZodRawShape>(
  shape: Shape
): z.ZodObject<Shape & { server_id: typeof serverId; zone_id: typeof zoneId }> {
  return z.object({ server_id: serverId, zone_id: zoneId, ...shape }).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PowerDnsClient): readonly McpTool[] {
  const listServersSchema = z.object({}).strict();
  const listServerSchema = withServer({});
  const cacheFlushSchema = withServer({ domain: z.string().min(1).describe("The domain name to flush from the cache") });
  const getConfigSchema = withServer({});
  const getConfigSettingSchema = withServer({
    config_setting_name: z.string().min(1).describe("The name of the setting to retrieve"),
  });
  const searchDataSchema = withServer({
    q: z.string().min(1).describe("The string to search for, '*' and '?' act as wildcards"),
    max: z.number().int().nonnegative().describe("Maximum number of entries to return"),
    object_type: z
      .enum(["all", "zone", "record", "comment"])
      .optional()
      .describe("Type of data to search for"),
  });
  const getStatsSchema = withServer({
    statistic: z.string().min(1).optional().describe("Return only this statistic"),
    includerings: z.boolean().optional().describe("Whether to include Ring items (default true)"),
  });
  const listTSIGKeysSchema = withServer({});
  const createTSIGKeySchema = withServer({ key: tsigKeySchema.describe("The TSIGKey to add") });
  const tsigKeyByIdSchema = withServer({ tsigkey_id: tsigkeyId });
  const putTSIGKeySchema = withServer({
    tsigkey_id: tsigkeyId,
    key: tsigKeySchema.describe("A (possibly stripped down) TSIGKey object with the new values"),
  });
  const listZonesSchema = withServer({
    zone: z.string().min(1).optional().describe("Only return this zone"),
    dnssec: z.boolean().optional().describe("Whether to include dnssec and edited_serial (default true)"),
  });
  const createZoneSchema = withServer({ zone: zoneSchema.describe("The zone to create"), rrsets: rrsetsFlag });
  const deleteZoneSchema = withZone({});
  const listZoneSchema = withZone({ rrsets: rrsetsFlag });
  const zoneBodySchema = withZone({ zone: zoneSchema.describe("The zone struct to patch with") });
  const axfrRetrieveSchema = withZone({});
  const listCryptokeysSchema = withZone({});
  const createCryptokeySchema = withZone({ key: cryptokeySchema.describe("Add a Cryptokey") });
  const cryptokeyByIdSchema = withZone({ cryptokey_id: cryptokeyId });
  const modifyCryptokeySchema = withZone({
    cryptokey_id: cryptokeyId,
    key: cryptokeySchema.describe("The Cryptokey to manipulate"),
  });
  const axfrExportSchema = withZone({});
  const listMetadataSchema = withZone({});
  const createMetadataSchema = withZone({
    metadata: metadataSchema.describe("Metadata object with list of values to create"),
  });
  const metadataByKindSchema = withZone({ metadata_kind: metadataKind });
  const modifyMetadataSchema = withZone({
    metadata_kind: metadataKind,
    metadata: metadataSchema.describe("Metadata to add or create"),
  });
  const notifySchema = withZone({});
  const rectifySchema = withZone({});

  return [
    {
      name: "list_servers",
      description: "List all PowerDNS servers known to the API (GET /servers).",
      method: "GET",
      path: "/servers",
      operationId: "listServers",
      inputSchema: listServersSchema,
      handler: (input) => run(listServersSchema, input, async () => client.listServers()),
    },
    {
      name: "list_server",
      description: "Retrieve a single server by id (GET /servers/{server_id}).",
      method: "GET",
      path: "/servers/{server_id}",
      operationId: "listServer",
      inputSchema: listServerSchema,
      handler: (input) => run(listServerSchema, input, async (p) => client.listServer(p.server_id)),
    },
    {
      name: "cache_flush_by_name",
      description: "Flush one cache entry by domain name (PUT /servers/{server_id}/cache/flush).",
      method: "PUT",
      path: "/servers/{server_id}/cache/flush",
      operationId: "cacheFlushByName",
      inputSchema: cacheFlushSchema,
      handler: (input) =>
        run(cacheFlushSchema, input, async (p) => client.cacheFlushByName(p.server_id, p.domain)),
    },
    {
      name: "get_config",
      description: "Return every ConfigSetting of a server (GET /servers/{server_id}/config).",
      method: "GET",
      path: "/servers/{server_id}/config",
      operationId: "getConfig",
      inputSchema: getConfigSchema,
      handler: (input) => run(getConfigSchema, input, async (p) => client.getConfig(p.server_id)),
    },
    {
      name: "get_config_setting",
      description: "Return one ConfigSetting by name (GET /servers/{server_id}/config/{config_setting_name}).",
      method: "GET",
      path: "/servers/{server_id}/config/{config_setting_name}",
      operationId: "getConfigSetting",
      inputSchema: getConfigSettingSchema,
      handler: (input) =>
        run(getConfigSettingSchema, input, async (p) =>
          client.getConfigSetting(p.server_id, p.config_setting_name)
        ),
    },
    {
      name: "search_data",
      description:
        "Search zones, records and comments of a server (GET /servers/{server_id}/search-data). Wildcards '*' and '?' are supported.",
      method: "GET",
      path: "/servers/{server_id}/search-data",
      operationId: "searchData",
      inputSchema: searchDataSchema,
      handler: (input) =>
        run(searchDataSchema, input, async (p) =>
          client.searchData(p.server_id, { q: p.q, max: p.max, object_type: p.object_type })
        ),
    },
    {
      name: "get_stats",
      description: "Query PowerDNS internal statistics (GET /servers/{server_id}/statistics).",
      method: "GET",
      path: "/servers/{server_id}/statistics",
      operationId: "getStats",
      inputSchema: getStatsSchema,
      handler: (input) =>
        run(getStatsSchema, input, async (p) =>
          client.getStats(p.server_id, { statistic: p.statistic, includerings: p.includerings })
        ),
    },
    {
      name: "list_tsig_keys",
      description: "List all TSIG keys of a server without their key material (GET /servers/{server_id}/tsigkeys).",
      method: "GET",
      path: "/servers/{server_id}/tsigkeys",
      operationId: "listTSIGKeys",
      inputSchema: listTSIGKeysSchema,
      handler: (input) => run(listTSIGKeysSchema, input, async (p) => client.listTSIGKeys(p.server_id)),
    },
    {
      name: "create_tsig_key",
      description: "Add a TSIG key (POST /servers/{server_id}/tsigkeys).",
      method: "POST",
      path: "/servers/{server_id}/tsigkeys",
      operationId: "createTSIGKey",
      inputSchema: createTSIGKeySchema,
      handler: (input) =>
        run(createTSIGKeySchema, input, async (p) => client.createTSIGKey(p.server_id, p.key as TSIGKey)),
    },
    {
      name: "delete_tsig_key",
      description: "Delete a TSIG key by id (DELETE /servers/{server_id}/tsigkeys/{tsigkey_id}).",
      method: "DELETE",
      path: "/servers/{server_id}/tsigkeys/{tsigkey_id}",
      operationId: "deleteTSIGKey",
      inputSchema: tsigKeyByIdSchema,
      handler: (input) =>
        run(tsigKeyByIdSchema, input, async (p) => client.deleteTSIGKey(p.server_id, p.tsigkey_id)),
    },
    {
      name: "get_tsig_key",
      description:
        "Get one TSIG key including its material (GET /servers/{server_id}/tsigkeys/{tsigkey_id}).",
      method: "GET",
      path: "/servers/{server_id}/tsigkeys/{tsigkey_id}",
      operationId: "getTSIGKey",
      inputSchema: tsigKeyByIdSchema,
      handler: (input) => run(tsigKeyByIdSchema, input, async (p) => client.getTSIGKey(p.server_id, p.tsigkey_id)),
    },
    {
      name: "put_tsig_key",
      description: "Change a TSIG key (PUT /servers/{server_id}/tsigkeys/{tsigkey_id}).",
      method: "PUT",
      path: "/servers/{server_id}/tsigkeys/{tsigkey_id}",
      operationId: "putTSIGKey",
      inputSchema: putTSIGKeySchema,
      handler: (input) =>
        run(putTSIGKeySchema, input, async (p) =>
          client.putTSIGKey(p.server_id, p.tsigkey_id, p.key as TSIGKey)
        ),
    },
    {
      name: "list_zones",
      description: "List all zones of a server (GET /servers/{server_id}/zones).",
      method: "GET",
      path: "/servers/{server_id}/zones",
      operationId: "listZones",
      inputSchema: listZonesSchema,
      handler: (input) =>
        run(listZonesSchema, input, async (p) =>
          client.listZones(p.server_id, { zone: p.zone, dnssec: p.dnssec })
        ),
    },
    {
      name: "create_zone",
      description: "Create a new domain and return the created Zone (POST /servers/{server_id}/zones).",
      method: "POST",
      path: "/servers/{server_id}/zones",
      operationId: "createZone",
      inputSchema: createZoneSchema,
      handler: (input) =>
        run(createZoneSchema, input, async (p) =>
          client.createZone(p.server_id, p.zone as Zone, { rrsets: p.rrsets })
        ),
    },
    {
      name: "delete_zone",
      description:
        "Delete a zone together with all attached metadata and rrsets (DELETE /servers/{server_id}/zones/{zone_id}).",
      method: "DELETE",
      path: "/servers/{server_id}/zones/{zone_id}",
      operationId: "deleteZone",
      inputSchema: deleteZoneSchema,
      handler: (input) => run(deleteZoneSchema, input, async (p) => client.deleteZone(p.server_id, p.zone_id)),
    },
    {
      name: "list_zone",
      description: "Retrieve one zone managed by a server (GET /servers/{server_id}/zones/{zone_id}).",
      method: "GET",
      path: "/servers/{server_id}/zones/{zone_id}",
      operationId: "listZone",
      inputSchema: listZoneSchema,
      handler: (input) =>
        run(listZoneSchema, input, async (p) =>
          client.listZone(p.server_id, p.zone_id, { rrsets: p.rrsets })
        ),
    },
    {
      name: "patch_zone",
      description:
        "Create, modify or delete RRsets and their comments in a zone (PATCH /servers/{server_id}/zones/{zone_id}).",
      method: "PATCH",
      path: "/servers/{server_id}/zones/{zone_id}",
      operationId: "patchZone",
      inputSchema: zoneBodySchema,
      handler: (input) =>
        run(zoneBodySchema, input, async (p) => client.patchZone(p.server_id, p.zone_id, p.zone as Zone)),
    },
    {
      name: "put_zone",
      description:
        "Modify basic zone data such as kind, masters, account or soa_edit (PUT /servers/{server_id}/zones/{zone_id}).",
      method: "PUT",
      path: "/servers/{server_id}/zones/{zone_id}",
      operationId: "putZone",
      inputSchema: zoneBodySchema,
      handler: (input) =>
        run(zoneBodySchema, input, async (p) => client.putZone(p.server_id, p.zone_id, p.zone as Zone)),
    },
    {
      name: "axfr_retrieve_zone",
      description:
        "Retrieve a slave zone from its master (PUT /servers/{server_id}/zones/{zone_id}/axfr-retrieve).",
      method: "PUT",
      path: "/servers/{server_id}/zones/{zone_id}/axfr-retrieve",
      operationId: "axfrRetrieveZone",
      inputSchema: axfrRetrieveSchema,
      handler: (input) =>
        run(axfrRetrieveSchema, input, async (p) => client.axfrRetrieveZone(p.server_id, p.zone_id)),
    },
    {
      name: "list_cryptokeys",
      description:
        "List all crypto keys of a zone except the private keys (GET /servers/{server_id}/zones/{zone_id}/cryptokeys).",
      method: "GET",
      path: "/servers/{server_id}/zones/{zone_id}/cryptokeys",
      operationId: "listCryptokeys",
      inputSchema: listCryptokeysSchema,
      handler: (input) =>
        run(listCryptokeysSchema, input, async (p) => client.listCryptokeys(p.server_id, p.zone_id)),
    },
    {
      name: "create_cryptokey",
      description:
        "Create a DNSSEC key for a zone (POST /servers/{server_id}/zones/{zone_id}/cryptokeys).",
      method: "POST",
      path: "/servers/{server_id}/zones/{zone_id}/cryptokeys",
      operationId: "createCryptokey",
      inputSchema: createCryptokeySchema,
      handler: (input) =>
        run(createCryptokeySchema, input, async (p) =>
          client.createCryptokey(p.server_id, p.zone_id, p.key as Cryptokey)
        ),
    },
    {
      name: "delete_cryptokey",
      description:
        "Delete a crypto key (DELETE /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}).",
      method: "DELETE",
      path: "/servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}",
      operationId: "deleteCryptokey",
      inputSchema: cryptokeyByIdSchema,
      handler: (input) =>
        run(cryptokeyByIdSchema, input, async (p) =>
          client.deleteCryptokey(p.server_id, p.zone_id, p.cryptokey_id)
        ),
    },
    {
      name: "get_cryptokey",
      description:
        "Get all data about a crypto key including the private key (GET /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}).",
      method: "GET",
      path: "/servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}",
      operationId: "getCryptokey",
      inputSchema: cryptokeyByIdSchema,
      handler: (input) =>
        run(cryptokeyByIdSchema, input, async (p) =>
          client.getCryptokey(p.server_id, p.zone_id, p.cryptokey_id)
        ),
    },
    {
      name: "modify_cryptokey",
      description:
        "(De)activate a crypto key (PUT /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}).",
      method: "PUT",
      path: "/servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}",
      operationId: "modifyCryptokey",
      inputSchema: modifyCryptokeySchema,
      handler: (input) =>
        run(modifyCryptokeySchema, input, async (p) =>
          client.modifyCryptokey(p.server_id, p.zone_id, p.cryptokey_id, p.key as Cryptokey)
        ),
    },
    {
      name: "axfr_export_zone",
      description:
        "Return the zone in AXFR format (GET /servers/{server_id}/zones/{zone_id}/export).",
      method: "GET",
      path: "/servers/{server_id}/zones/{zone_id}/export",
      operationId: "axfrExportZone",
      inputSchema: axfrExportSchema,
      handler: (input) =>
        run(axfrExportSchema, input, async (p) => client.axfrExportZone(p.server_id, p.zone_id)),
    },
    {
      name: "list_metadata",
      description:
        "Get all metadata associated with a zone (GET /servers/{server_id}/zones/{zone_id}/metadata).",
      method: "GET",
      path: "/servers/{server_id}/zones/{zone_id}/metadata",
      operationId: "listMetadata",
      inputSchema: listMetadataSchema,
      handler: (input) =>
        run(listMetadataSchema, input, async (p) => client.listMetadata(p.server_id, p.zone_id)),
    },
    {
      name: "create_metadata",
      description:
        "Create metadata entries of a given kind for a zone (POST /servers/{server_id}/zones/{zone_id}/metadata).",
      method: "POST",
      path: "/servers/{server_id}/zones/{zone_id}/metadata",
      operationId: "createMetadata",
      inputSchema: createMetadataSchema,
      handler: (input) =>
        run(createMetadataSchema, input, async (p) =>
          client.createMetadata(p.server_id, p.zone_id, p.metadata as Metadata)
        ),
    },
    {
      name: "delete_metadata",
      description:
        "Delete all items of one kind of zone metadata (DELETE /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}).",
      method: "DELETE",
      path: "/servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}",
      operationId: "deleteMetadata",
      inputSchema: metadataByKindSchema,
      handler: (input) =>
        run(metadataByKindSchema, input, async (p) =>
          client.deleteMetadata(p.server_id, p.zone_id, p.metadata_kind)
        ),
    },
    {
      name: "get_metadata",
      description:
        "Get one kind of zone metadata (GET /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}).",
      method: "GET",
      path: "/servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}",
      operationId: "getMetadata",
      inputSchema: metadataByKindSchema,
      handler: (input) =>
        run(metadataByKindSchema, input, async (p) => client.getMetadata(p.server_id, p.zone_id, p.metadata_kind)),
    },
    {
      name: "modify_metadata",
      description:
        "Replace one kind of zone metadata (PUT /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}).",
      method: "PUT",
      path: "/servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}",
      operationId: "modifyMetadata",
      inputSchema: modifyMetadataSchema,
      handler: (input) =>
        run(modifyMetadataSchema, input, async (p) =>
          client.modifyMetadata(p.server_id, p.zone_id, p.metadata_kind, p.metadata as Metadata)
        ),
    },
    {
      name: "notify_zone",
      description:
        "Send a DNS NOTIFY to all slaves of a zone (PUT /servers/{server_id}/zones/{zone_id}/notify).",
      method: "PUT",
      path: "/servers/{server_id}/zones/{zone_id}/notify",
      operationId: "notifyZone",
      inputSchema: notifySchema,
      handler: (input) => run(notifySchema, input, async (p) => client.notifyZone(p.server_id, p.zone_id)),
    },
    {
      name: "rectify_zone",
      description: "Rectify the zone data (PUT /servers/{server_id}/zones/{zone_id}/rectify).",
      method: "PUT",
      path: "/servers/{server_id}/zones/{zone_id}/rectify",
      operationId: "rectifyZone",
      inputSchema: rectifySchema,
      handler: (input) => run(rectifySchema, input, async (p) => client.rectifyZone(p.server_id, p.zone_id)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PowerDnsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PowerDnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PowerDnsClient());

export type { ClientOptions };
