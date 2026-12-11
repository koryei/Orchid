/**
 * Semantic MCP server for the watchful.li API
 * (`apisguru-apis-watchful.li-1.0.0-swagger`).
 *
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OrchidClient,
  createClient,
  type Audit,
  type Extension,
  type Feedback,
  type Log,
  type Site,
  type SsoUsers,
  type Tag,
} from "./client.js";
import { assertSafePayload, scrubSecrets } from "./security.js";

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

/** Semantic MCP server exposing every operation of watchful.li. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-watchful.li-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const idSchema = z.number().int().min(1).describe("Numeric resource identifier");

const fieldsSchema = z.string().optional().describe("Fields to return separated by commas: name,id");

const pagedSchema = z
  .object({
    fields: fieldsSchema,
    limit: z.number().int().min(1).optional().describe("Number of objects to return (max 100, default 25)"),
    limitstart: z.number().int().min(0).optional().describe("Start of the return (default 0)"),
    order: z.string().optional().describe("ORDER BY fields separated by commas, suffix + or - for ASC/DESC"),
  })
  .strict();

const idParamSchema = z.object({ id: idSchema }).strict();

const idWithFieldsSchema = z.object({ id: idSchema, fields: fieldsSchema }).strict();

const flagSchema = z.union([z.literal(1), z.literal(0)]);

const logTypeValues = [
  "",
  "plugin_sends_error",
  "curlerror",
  "modified_file",
  "word_not_in_homepage",
  "file_not_exists",
  "update_available",
  "new_extension",
  "deleted_extension",
  "extension_not_saved",
  "modified_value_files",
  "custom",
] as const;

const siteLogTypeValues = [
  "",
  "plugin_sends_error",
  "curlerror",
  "modified_file",
  "word_not_in_homepage",
  "file_not_exists",
  "update_available",
  "new_extension",
  "deleted_extension",
  "extension_not_saved",
  "modified_value_files",
] as const;

const logTypeSchema = z.enum(logTypeValues).describe("Type of the log");
const siteLogTypeSchema = z.enum(siteLogTypeValues).describe("Type of the log");

const tagTypeValues = ["", "default", "success", "warning", "important", "info", "inverse"] as const;
const tagTypeSchema = z.enum(tagTypeValues).describe("Bootstrap colour of the tag");

const auditSchema = z.object({ id: idSchema }).strict();

const feedbackSchema = z.object({ id: idSchema }).strict();

const extensionSchema = z
  .object({
    date: z.string().optional(),
    ext_name: z.string().optional(),
    idx_site: idSchema,
    newVersion: z.string().optional(),
    type: z.string(),
    url: z.string().optional(),
    vUpdate: z.number().int().optional(),
    version: z.string().optional(),
  })
  .strict();

const postLogSchema = z
  .object({
    log_date: z.string().optional().describe("Datetime of the log"),
    log_entry: z.string().describe("Log information"),
    log_level: z.number().int().describe("Level of log"),
  })
  .strict();

const postSiteSchema = z
  .object({
    access_url: z.string().describe("URL of the site"),
    admin_url: z.string().optional().describe("Administration URL"),
    akeebaProfile: z.string().optional().describe("Akeeba profile"),
    backupSchedule: z.string().optional().describe("Backup schedule"),
    dateBackup: z.string().optional().describe("Date of the backup"),
    name: z.string().optional().describe("Friendly name for the site"),
    notes: z.string().optional().describe("Personal note for the site"),
    published: z.boolean().optional().describe("Published status of the site"),
    secret_word: z.string().optional().describe("Watchful secret word"),
    tags: z.string().optional().describe("JSON encoded array of tags for the site"),
    word_akeeba: z.string().optional().describe("Akeeba backup word"),
    word_check: z.string().optional().describe("Word checked for uptime"),
  })
  .strict();

const ssoUserSchema = z
  .object({
    email: z.string().describe("Email of the SSO user"),
    groupid: z.number().int().describe("Security Joomla group ID"),
    id: idSchema.describe("Unique identifier for the SSO user"),
    lastLoginDate: z.string().optional().describe("Last login date on the remote site"),
    lastLoginSite: z.number().int().optional().describe("Site ID of the last remote login"),
    name: z.string().describe("Account display name"),
    password: z.string().describe("Password of the SSO user"),
    userid: z.number().int().describe("Watchful user account"),
    username: z.string().describe("Username of the SSO user"),
  })
  .strict();

const tagSchema = z
  .object({
    id: idSchema,
    name: z.string().describe("Friendly name for the tag"),
    nbSites: z.number().int().optional().describe("Number of sites using this tag"),
    type: z
      .enum(["default", "success", "warning", "important", "info", "inverse"])
      .optional()
      .describe("Bootstrap colour of the tag"),
  })
  .strict();

const reportQuerySchema = z
  .object({
    from: z.string().optional().describe("Start of the report, format YYYY-MM-DD, default today-30d"),
    to: z.string().optional().describe("End of the report, format YYYY-MM-DD, default today"),
    reports: z.string().optional().describe("Types of reports separated by commas: Ga,Logs,Uptime"),
    log_type: siteLogTypeSchema.optional(),
    compare: flagSchema.optional().describe("Show previous values in the Google Analytics graph"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: scrubSecrets(message) }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafePayload(input);
  } catch (error) {
    return errorResult(error);
  }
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
  const auditsQuery = z
    .object({
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  const extensionsQuery = z
    .object({
      ext_name: z.string().optional().describe("LIKE search on the extension name"),
      siteids: z.string().optional().describe("Comma separated list of site ids"),
      ext_prefix: z.string().optional().describe("LIKE search on the technical prefix com_xxxx"),
      version: z.string().optional().describe("LIKE search on the version"),
      vUpdate: flagSchema.optional().describe("Only extensions with an available update"),
      fields: fieldsSchema,
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  const logsQuery = z
    .object({
      log_type: logTypeSchema.optional(),
      log_entry: z.string().optional(),
      from: z.string().optional().describe("Logs after this date, format YYYY-MM-DD HH:MM:SS"),
      to: z.string().optional().describe("Logs before this date, format YYYY-MM-DD HH:MM:SS"),
      fields: fieldsSchema,
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  const exportLogsQuery = z
    .object({
      format: z.enum(["csv", "pdf"]).describe("Format of the exported file"),
      site: z.number().int().optional().describe("Site id of the log"),
      filter_type: logTypeSchema.optional(),
      search: z.string().optional(),
      startdate: z.string().optional().describe("Logs after this date, format YYYY-MM-DD HH:MM:SS"),
      enddate: z.string().optional().describe("Logs before this date, format YYYY-MM-DD HH:MM:SS"),
      limit: z.number().int().min(1).optional(),
      startid: z.number().int().min(0).optional(),
    })
    .strict();

  const sitesQuery = z
    .object({
      siteids: z.string().optional(),
      name: z.string().optional(),
      access_url: z.string().optional(),
      j_version: z.string().optional(),
      ip: z.string().optional(),
      jUpdate: flagSchema.optional().describe("Joomla core update status (1 required, 0 not required)"),
      canUpdate: flagSchema.optional(),
      published: flagSchema.optional(),
      error: z.string().optional(),
      nbUpdates: z.string().optional(),
      up: flagSchema.optional().describe("Is online"),
      fields: fieldsSchema,
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  const siteLogsQuery = z
    .object({
      log_entry: z.string().optional(),
      log_type: siteLogTypeSchema.optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      fields: fieldsSchema,
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  const siteTagsQuery = z
    .object({
      name: z.string().optional(),
      type: tagTypeSchema.optional(),
      fields: fieldsSchema,
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  const sitesByTagsQuery = z
    .object({
      name: z.string().optional(),
      access_url: z.string().optional(),
      j_version: z.string().optional(),
      ip: z.string().optional(),
      jUpdate: flagSchema.optional(),
      published: flagSchema.optional(),
      error: z.string().optional(),
      nbUpdates: z.string().optional(),
      up: flagSchema.optional(),
      fields: fieldsSchema,
      limit: z.number().int().min(1).optional(),
      limitstart: z.number().int().min(0).optional(),
      order: z.string().optional(),
    })
    .strict();

  return [
    {
      name: "getAudits",
      description: "Returns a list of audits (GET /audits).",
      method: "GET",
      path: "/audits",
      operationId: "getAudits",
      inputSchema: auditsQuery,
      handler: (input) => run(auditsQuery, input, async (parsed): Promise<Audit[]> => client.getAudits(parsed)),
    },
    {
      name: "getFieldsAudits",
      description: "Returns the list of audit fields (GET /audits/metadata).",
      method: "GET",
      path: "/audits/metadata",
      operationId: "getFieldsAudits",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getFieldsAudits()),
    },
    {
      name: "deleteAuditById",
      description: "Deletes a specific audit by ID (DELETE /audits/{id}).",
      method: "DELETE",
      path: "/audits/{id}",
      operationId: "deleteAuditById",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.deleteAuditById(parsed.id)),
    },
    {
      name: "getAuditById",
      description: "Returns an audit based on its ID (GET /audits/{id}).",
      method: "GET",
      path: "/audits/{id}",
      operationId: "getAuditById",
      inputSchema: idWithFieldsSchema,
      handler: (input) =>
        run(idWithFieldsSchema, input, async (parsed): Promise<Audit> =>
          client.getAuditById(parsed.id, { fields: parsed.fields })
        ),
    },
    {
      name: "getExtensions",
      description: "Returns a list of extensions (GET /extensions).",
      method: "GET",
      path: "/extensions",
      operationId: "getExtensions",
      inputSchema: extensionsQuery,
      handler: (input) =>
        run(extensionsQuery, input, async (parsed): Promise<Extension[]> => client.getExtensions(parsed)),
    },
    {
      name: "getFieldsExtensions",
      description: "Returns the list of extension fields (GET /extensions/metadata).",
      method: "GET",
      path: "/extensions/metadata",
      operationId: "getFieldsExtensions",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getFieldsExtensions()),
    },
    {
      name: "ignoreExtensionUpdate",
      description: "Sets 'ignore updates' for a given extension / site_id (POST /extensions/{id}/ignore).",
      method: "POST",
      path: "/extensions/{id}/ignore",
      operationId: "ignoreExtensionUpdate",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.ignoreExtensionUpdate(parsed.id)),
    },
    {
      name: "unignoreExtensionUpdate",
      description: "Removes 'ignore updates' for a given extension (POST /extensions/{id}/unignore).",
      method: "POST",
      path: "/extensions/{id}/unignore",
      operationId: "unignoreExtensionUpdate",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.unignoreExtensionUpdate(parsed.id)),
    },
    {
      name: "updateExtension",
      description: "Updates the extension on the remote site (POST /extensions/{id}/update).",
      method: "POST",
      path: "/extensions/{id}/update",
      operationId: "updateExtension",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.updateExtension(parsed.id)),
    },
    {
      name: "getFeedbacks",
      description: "Returns a list of feedbacks (GET /feedbacks).",
      method: "GET",
      path: "/feedbacks",
      operationId: "getFeedbacks",
      inputSchema: z.object({ fields: fieldsSchema }).strict(),
      handler: (input) =>
        run(z.object({ fields: fieldsSchema }).strict(), input, async (parsed): Promise<Feedback[]> =>
          client.getFeedbacks(parsed)
        ),
    },
    {
      name: "createFeedbacks",
      description: "Creates a feedback (POST /feedbacks).",
      method: "POST",
      path: "/feedbacks",
      operationId: "createFeedbacks",
      inputSchema: z.object({ body: feedbackSchema }).strict(),
      handler: (input) =>
        run(z.object({ body: feedbackSchema }).strict(), input, async (parsed): Promise<Audit> =>
          client.createFeedbacks(parsed.body)
        ),
    },
    {
      name: "getFieldsFeedbacks",
      description: "Returns the list of feedback fields (GET /feedbacks/metadata).",
      method: "GET",
      path: "/feedbacks/metadata",
      operationId: "getFieldsFeedbacks",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getFieldsFeedbacks()),
    },
    {
      name: "getLogs",
      description: "Returns a list of logs (GET /logs).",
      method: "GET",
      path: "/logs",
      operationId: "getLogs",
      inputSchema: logsQuery,
      handler: (input) => run(logsQuery, input, async (parsed): Promise<Log[]> => client.getLogs(parsed)),
    },
    {
      name: "getExportLogs",
      description: "Returns a CSV or PDF file containing the list of logs (GET /logs/export).",
      method: "GET",
      path: "/logs/export",
      operationId: "getExportLogs",
      inputSchema: exportLogsQuery,
      handler: (input) =>
        run(exportLogsQuery, input, async (parsed): Promise<string> => client.getExportLogs(parsed)),
    },
    {
      name: "getFieldsLogs",
      description: "Returns the list of log fields (GET /logs/metadata).",
      method: "GET",
      path: "/logs/metadata",
      operationId: "getFieldsLogs",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getFieldsLogs()),
    },
    {
      name: "getTypesLogs",
      description: "Returns the list of log types (GET /logs/types).",
      method: "GET",
      path: "/logs/types",
      operationId: "getTypesLogs",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getTypesLogs()),
    },
    {
      name: "deleteLogById",
      description: "Deletes a specific log (DELETE /logs/{id}).",
      method: "DELETE",
      path: "/logs/{id}",
      operationId: "deleteLogById",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.deleteLogById(parsed.id)),
    },
    {
      name: "postPackages",
      description: "Uploads a package (POST /packages).",
      method: "POST",
      path: "/packages",
      operationId: "postPackages",
      inputSchema: z.object({ body: z.unknown().optional() }).strict(),
      handler: (input) =>
        run(z.object({ body: z.unknown().optional() }).strict(), input, async (parsed): Promise<unknown> =>
          client.postPackages(parsed.body)
        ),
    },
    {
      name: "getSiteReport",
      description: "Returns a PDF report for a specific site (GET /reports/sites/{id}).",
      method: "GET",
      path: "/reports/sites/{id}",
      operationId: "getSiteReport",
      inputSchema: z.object({ id: idSchema }).merge(reportQuerySchema).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(reportQuerySchema).strict(),
          input,
          async (parsed): Promise<string> => {
            const { id, ...query } = parsed;
            return client.getSiteReport(id, query);
          }
        ),
    },
    {
      name: "getTagReport",
      description: "Returns a PDF report for a specific tag (GET /reports/tags/{id}).",
      method: "GET",
      path: "/reports/tags/{id}",
      operationId: "getTagReport",
      inputSchema: z.object({ id: idSchema }).merge(reportQuerySchema).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(reportQuerySchema).strict(),
          input,
          async (parsed): Promise<string> => {
            const { id, ...query } = parsed;
            return client.getTagReport(id, query);
          }
        ),
    },
    {
      name: "getSites",
      description: "Returns a list of sites (GET /sites).",
      method: "GET",
      path: "/sites",
      operationId: "getSites",
      inputSchema: sitesQuery,
      handler: (input) => run(sitesQuery, input, async (parsed): Promise<Site[]> => client.getSites(parsed)),
    },
    {
      name: "createSite",
      description: "Creates a site (POST /sites).",
      method: "POST",
      path: "/sites",
      operationId: "createSite",
      inputSchema: z.object({ body: postSiteSchema }).strict(),
      handler: (input) =>
        run(z.object({ body: postSiteSchema }).strict(), input, async (parsed): Promise<Site> =>
          client.createSite(parsed.body)
        ),
    },
    {
      name: "getFieldsSites",
      description: "Returns the list of site fields (GET /sites/metadata).",
      method: "GET",
      path: "/sites/metadata",
      operationId: "getFieldsSites",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getFieldsSites()),
    },
    {
      name: "deleteSiteById",
      description: "Deletes a specific site (DELETE /sites/{id}).",
      method: "DELETE",
      path: "/sites/{id}",
      operationId: "deleteSiteById",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.deleteSiteById(parsed.id)),
    },
    {
      name: "getSiteById",
      description: "Returns a site based on its ID (GET /sites/{id}).",
      method: "GET",
      path: "/sites/{id}",
      operationId: "getSiteById",
      inputSchema: idWithFieldsSchema,
      handler: (input) =>
        run(idWithFieldsSchema, input, async (parsed): Promise<Site> =>
          client.getSiteById(parsed.id, { fields: parsed.fields })
        ),
    },
    {
      name: "updateSite",
      description: "Updates a site (PUT /sites/{id}).",
      method: "PUT",
      path: "/sites/{id}",
      operationId: "updateSite",
      inputSchema: z.object({ id: idSchema, body: postSiteSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: postSiteSchema }).strict(), input, async (parsed): Promise<Site> =>
          client.updateSite(parsed.id, parsed.body)
        ),
    },
    {
      name: "getSiteAudits",
      description: "Returns audits for a specific website (GET /sites/{id}/audits).",
      method: "GET",
      path: "/sites/{id}/audits",
      operationId: "getSiteAudits",
      inputSchema: z.object({ id: idSchema }).merge(pagedSchema).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(pagedSchema).strict(),
          input,
          async (parsed): Promise<Audit[]> => {
            const { id, ...query } = parsed;
            return client.getSiteAudits(id, query);
          }
        ),
    },
    {
      name: "createAudits",
      description: "Creates an audit for the site (POST /sites/{id}/audits).",
      method: "POST",
      path: "/sites/{id}/audits",
      operationId: "createAudits",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<Audit> => client.createAudits(parsed.id)),
    },
    {
      name: "addSiteToBackupQueue",
      description: "Adds the site to the backup queue (POST /sites/{id}/backupnow).",
      method: "POST",
      path: "/sites/{id}/backupnow",
      operationId: "addSiteToBackupQueue",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<Site> => client.addSiteToBackupQueue(parsed.id)),
    },
    {
      name: "getBackupProfiles",
      description: "Returns the backup profile of a site (GET /sites/{id}/backupprofiles).",
      method: "GET",
      path: "/sites/{id}/backupprofiles",
      operationId: "getBackupProfiles",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<unknown> => client.getBackupProfiles(parsed.id)),
    },
    {
      name: "getListBackups",
      description: "Lists the latest backups of a site (GET /sites/{id}/backups).",
      method: "GET",
      path: "/sites/{id}/backups",
      operationId: "getListBackups",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<unknown> => client.getListBackups(parsed.id)),
    },
    {
      name: "startSiteBackup",
      description: "Starts a remote backup for the site (POST /sites/{id}/backupstart).",
      method: "POST",
      path: "/sites/{id}/backupstart",
      operationId: "startSiteBackup",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<Site> => client.startSiteBackup(parsed.id)),
    },
    {
      name: "stepSiteBackup",
      description: "Steps (continues) a remote backup for the site (POST /sites/{id}/backupstep).",
      method: "POST",
      path: "/sites/{id}/backupstep",
      operationId: "stepSiteBackup",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<Site> => client.stepSiteBackup(parsed.id)),
    },
    {
      name: "getSiteExtensions",
      description: "Gets the extensions installed on a site (GET /sites/{id}/extensions).",
      method: "GET",
      path: "/sites/{id}/extensions",
      operationId: "getSiteExtensions",
      inputSchema: z.object({ id: idSchema }).merge(pagedSchema).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(pagedSchema).strict(),
          input,
          async (parsed): Promise<Extension[]> => {
            const { id, ...query } = parsed;
            return client.getSiteExtensions(id, query);
          }
        ),
    },
    {
      name: "installExtension",
      description: "Installs an extension on a site from a URL (POST /sites/{id}/extensions).",
      method: "POST",
      path: "/sites/{id}/extensions",
      operationId: "installExtension",
      inputSchema: z.object({ id: idSchema, url: z.string().url() }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, url: z.string().url() }).strict(), input, async (parsed): Promise<unknown> =>
          client.installExtension(parsed.id, parsed.url)
        ),
    },
    {
      name: "getSiteLogs",
      description: "Returns logs for a specific website (GET /sites/{id}/logs).",
      method: "GET",
      path: "/sites/{id}/logs",
      operationId: "getSiteLogs",
      inputSchema: z.object({ id: idSchema }).merge(siteLogsQuery).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(siteLogsQuery).strict(),
          input,
          async (parsed): Promise<Log[]> => {
            const { id, ...query } = parsed;
            return client.getSiteLogs(id, query);
          }
        ),
    },
    {
      name: "CreateLog",
      description: "Creates a custom log for a specific website (POST /sites/{id}/logs).",
      method: "POST",
      path: "/sites/{id}/logs",
      operationId: "CreateLog",
      inputSchema: z.object({ id: idSchema, body: postLogSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: postLogSchema }).strict(), input, async (parsed): Promise<Log> =>
          client.createLog(parsed.id, parsed.body)
        ),
    },
    {
      name: "deleteMonitor",
      description: "Deletes the uptime monitor of a site (DELETE /sites/{id}/monitor).",
      method: "DELETE",
      path: "/sites/{id}/monitor",
      operationId: "deleteMonitor",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<unknown> => client.deleteMonitor(parsed.id)),
    },
    {
      name: "postMonitor",
      description: "Creates the uptime monitor of a site (POST /sites/{id}/monitor).",
      method: "POST",
      path: "/sites/{id}/monitor",
      operationId: "postMonitor",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed): Promise<unknown> => client.postMonitor(parsed.id)),
    },
    {
      name: "scanner",
      description: "Scans the site for malware (GET /sites/{id}/scanner).",
      method: "GET",
      path: "/sites/{id}/scanner",
      operationId: "scanner",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed): Promise<string> => client.scanner(parsed.id)),
    },
    {
      name: "seoAnalyze",
      description: "Runs a SEO analyse for a page (GET /sites/{id}/seo).",
      method: "GET",
      path: "/sites/{id}/seo",
      operationId: "seoAnalyze",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed): Promise<string> => client.seoAnalyze(parsed.id)),
    },
    {
      name: "getSiteTags",
      description: "Returns tags for a specific website (GET /sites/{id}/tags).",
      method: "GET",
      path: "/sites/{id}/tags",
      operationId: "getSiteTags",
      inputSchema: z.object({ id: idSchema }).merge(siteTagsQuery).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(siteTagsQuery).strict(),
          input,
          async (parsed): Promise<Tag[]> => {
            const { id, ...query } = parsed;
            return client.getSiteTags(id, query);
          }
        ),
    },
    {
      name: "postTags",
      description: "Adds tags to a specific website (POST /sites/{id}/tags).",
      method: "POST",
      path: "/sites/{id}/tags",
      operationId: "postTags",
      inputSchema: z.object({ id: idSchema, body: tagSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: tagSchema }).strict(), input, async (parsed): Promise<Site> =>
          client.postTags(parsed.id, parsed.body)
        ),
    },
    {
      name: "updateJoomla",
      description: "Updates the Joomla core on the remote site (POST /sites/{id}/updatejoomla).",
      method: "POST",
      path: "/sites/{id}/updatejoomla",
      operationId: "updateJoomla",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed): Promise<string> => client.updateJoomla(parsed.id)),
    },
    {
      name: "getUptime",
      description: "Returns uptime data for a site (GET /sites/{id}/uptime).",
      method: "GET",
      path: "/sites/{id}/uptime",
      operationId: "getUptime",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed): Promise<unknown> => client.getUptime(parsed.id)),
    },
    {
      name: "validateSite",
      description: "Validates the site and returns the new logs (GET /sites/{id}/validate).",
      method: "GET",
      path: "/sites/{id}/validate",
      operationId: "validateSite",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed): Promise<Log> => client.validateSite(parsed.id)),
    },
    {
      name: "validateDebugSite",
      description: "Validates the site and returns the debug information (GET /sites/{id}/validatedebug).",
      method: "GET",
      path: "/sites/{id}/validatedebug",
      operationId: "validateDebugSite",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<Log> => client.validateDebugSite(parsed.id)),
    },
    {
      name: "getSsoUsers",
      description: "Returns a list of SSO users (GET /ssousers).",
      method: "GET",
      path: "/ssousers",
      operationId: "getSsoUsers",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<SsoUsers[]> => client.getSsoUsers()),
    },
    {
      name: "CreateSsoUsers",
      description: "Creates a SSO user (POST /ssousers).",
      method: "POST",
      path: "/ssousers",
      operationId: "CreateSsoUsers",
      inputSchema: z.object({ body: ssoUserSchema }).strict(),
      handler: (input) =>
        run(z.object({ body: ssoUserSchema }).strict(), input, async (parsed): Promise<SsoUsers> =>
          client.createSsoUsers(parsed.body)
        ),
    },
    {
      name: "deleteSsoUserById",
      description: "Deletes a specific SSO user (DELETE /ssousers/{id}).",
      method: "DELETE",
      path: "/ssousers/{id}",
      operationId: "deleteSsoUserById",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.deleteSsoUserById(parsed.id)),
    },
    {
      name: "getSsoUsersById",
      description: "Returns a SSO user based on its ID (GET /ssousers/{id}).",
      method: "GET",
      path: "/ssousers/{id}",
      operationId: "getSsoUsersById",
      inputSchema: idWithFieldsSchema,
      handler: (input) =>
        run(idWithFieldsSchema, input, async (parsed): Promise<SsoUsers> =>
          client.getSsoUsersById(parsed.id, { fields: parsed.fields })
        ),
    },
    {
      name: "UpdateSsoUsers",
      description: "Updates a SSO user (PUT /ssousers/{id}).",
      method: "PUT",
      path: "/ssousers/{id}",
      operationId: "UpdateSsoUsers",
      inputSchema: z.object({ id: idSchema, body: ssoUserSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: ssoUserSchema }).strict(), input, async (parsed): Promise<SsoUsers> =>
          client.updateSsoUsers(parsed.id, parsed.body)
        ),
    },
    {
      name: "getTags",
      description: "Returns a list of tags (GET /tags).",
      method: "GET",
      path: "/tags",
      operationId: "getTags",
      inputSchema: siteTagsQuery,
      handler: (input) => run(siteTagsQuery, input, async (parsed): Promise<Tag[]> => client.getTags(parsed)),
    },
    {
      name: "CreateTags",
      description: "Creates a tag (POST /tags).",
      method: "POST",
      path: "/tags",
      operationId: "CreateTags",
      inputSchema: z.object({ body: tagSchema }).strict(),
      handler: (input) =>
        run(z.object({ body: tagSchema }).strict(), input, async (parsed): Promise<Tag> =>
          client.createTags(parsed.body)
        ),
    },
    {
      name: "getFieldsTags",
      description: "Returns the list of tag fields (GET /tags/metadata).",
      method: "GET",
      path: "/tags/metadata",
      operationId: "getFieldsTags",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getFieldsTags()),
    },
    {
      name: "deleteTagById",
      description: "Deletes a specific tag (DELETE /tags/{id}).",
      method: "DELETE",
      path: "/tags/{id}",
      operationId: "deleteTagById",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed): Promise<string> => client.deleteTagById(parsed.id)),
    },
    {
      name: "getTagById",
      description: "Returns a tag based on its ID (GET /tags/{id}).",
      method: "GET",
      path: "/tags/{id}",
      operationId: "getTagById",
      inputSchema: idWithFieldsSchema,
      handler: (input) =>
        run(idWithFieldsSchema, input, async (parsed): Promise<Tag> =>
          client.getTagById(parsed.id, { fields: parsed.fields })
        ),
    },
    {
      name: "updateTag",
      description: "Updates a tag (PUT /tags/{id}).",
      method: "PUT",
      path: "/tags/{id}",
      operationId: "updateTag",
      inputSchema: z.object({ id: idSchema, body: tagSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: tagSchema }).strict(), input, async (parsed): Promise<Tag> =>
          client.updateTag(parsed.id, parsed.body)
        ),
    },
    {
      name: "getSitesByTags",
      description: "Returns the sites carrying a specific tag (GET /tags/{id}/sites).",
      method: "GET",
      path: "/tags/{id}/sites",
      operationId: "getSitesByTags",
      inputSchema: z.object({ id: idSchema }).merge(sitesByTagsQuery).strict(),
      handler: (input) =>
        run(
          z.object({ id: idSchema }).merge(sitesByTagsQuery).strict(),
          input,
          async (parsed): Promise<Site[]> => {
            const { id, ...query } = parsed;
            return client.getSitesByTags(id, query);
          }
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());
