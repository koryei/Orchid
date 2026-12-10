import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Branding,
  type ClientOptions,
  type Companies,
  type Company,
  type Configuration,
  type Connection,
  type Connections,
  type DateRange,
  type Integrations,
  type LocalizationInfo,
  type SyncFlowUrl,
  type SyncSummary,
  type SyncToLatestArgs,
  type UpdateConnection,
  type VisibleAccounts,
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

/** Semantic MCP server exposing every operation of the Sync for Commerce API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-sync-for-commerce-1.1-openapi";
const SERVER_VERSION = "0.0.1";

const uuid = z.string().uuid();

const pagingShape = {
  page: z.number().int().min(0).optional().describe("Page number, 1-based (Codat paging)"),
  pageSize: z.number().int().min(1).max(5000).optional().describe("Records per page, 1-5000"),
  query: z.string().optional().describe("Codat query string filter"),
  orderBy: z.string().optional().describe("Field to order results by, prefix with - for descending"),
};

const visibleAccountsBody = z
  .object({
    visibleAccounts: z.array(z.string()).nullable().optional().describe("Account identifiers visible on Sync Flow"),
  })
  .strict();

const localizationEntry = z
  .object({
    required: z.boolean().optional(),
    text: z.string().nullable().optional(),
  })
  .strict();

const localizationInfoBody = z
  .record(z.string(), localizationEntry)
  .describe("Map of Sync Flow text field name to its localization preference");

const dateRangeBody = z
  .object({
    start: z.string().optional().describe("Start date of the sync (ISO 8601)"),
    finish: z.string().optional().describe("Finish date of the sync (ISO 8601)"),
  })
  .strict();

const syncToLatestBody = z
  .object({
    syncTo: z.string().nullable().optional().describe("DateTime up to which the sync runs"),
  })
  .strict();

const updateConnectionBody = z
  .object({
    status: z.string().nullable().optional().describe("New authorization status for the connection"),
  })
  .strict();

const createCompanyBody = z
  .object({
    name: z.string().min(1).describe("Name of the company in Codat"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_visible_accounts",
      description:
        "List the accounts visible on Sync Flow for a client and platform (GET /clients/{clientId}/config/ui/accounts/platform/{platformKey}).",
      method: "GET",
      path: "/clients/{clientId}/config/ui/accounts/platform/{platformKey}",
      operationId: "get-visible-accounts",
      inputSchema: z.object({ clientId: uuid, platformKey: uuid }).strict(),
      handler: (input) =>
        run(
          z.object({ clientId: uuid, platformKey: uuid }).strict(),
          input,
          async (parsed): Promise<VisibleAccounts> =>
            client.getVisibleAccounts(parsed.clientId, parsed.platformKey)
        ),
    },
    {
      name: "request_sync",
      description:
        "Run a Commerce sync from the last successful sync up to the given date (POST /companies/{companyId}/sync/commerce/latest).",
      method: "POST",
      path: "/companies/{companyId}/sync/commerce/latest",
      operationId: "request-sync",
      inputSchema: z.object({ companyId: uuid, body: syncToLatestBody.optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ companyId: uuid, body: syncToLatestBody.optional() }).strict(),
          input,
          async (parsed): Promise<SyncSummary> =>
            client.requestSync(parsed.companyId, (parsed.body ?? {}) as SyncToLatestArgs)
        ),
    },
    {
      name: "get_configuration",
      description:
        "Retrieve the current sync configuration preferences for a company (GET /config/companies/{companyId}/sync/commerce).",
      method: "GET",
      path: "/config/companies/{companyId}/sync/commerce",
      operationId: "get-configuration",
      inputSchema: z.object({ companyId: uuid }).strict(),
      handler: (input) =>
        run(z.object({ companyId: uuid }).strict(), input, async (parsed): Promise<Configuration> =>
          client.getConfiguration(parsed.companyId)
        ),
    },
    {
      name: "set_configuration",
      description:
        "Create or update sync configuration preferences for a company (POST /config/companies/{companyId}/sync/commerce).",
      method: "POST",
      path: "/config/companies/{companyId}/sync/commerce",
      operationId: "set-configuration",
      inputSchema: z.object({ companyId: uuid }).strict(),
      handler: (input) =>
        run(z.object({ companyId: uuid }).strict(), input, async (parsed): Promise<Configuration> =>
          client.setConfiguration(parsed.companyId)
        ),
    },
    {
      name: "list_integrations",
      description:
        "List Codat supported integrations with datatype support and release state (GET /config/integrations).",
      method: "GET",
      path: "/config/integrations",
      operationId: "list-integrations",
      inputSchema: z.object(pagingShape).strict(),
      handler: (input) =>
        run(z.object(pagingShape).strict(), input, async (parsed): Promise<Integrations> =>
          client.listIntegrations(parsed)
        ),
    },
    {
      name: "get_integration_branding",
      description:
        "Retrieve branding assets for an integration (GET /config/integrations/{platformKey}/branding).",
      method: "GET",
      path: "/config/integrations/{platformKey}/branding",
      operationId: "get-integration-branding",
      inputSchema: z.object({ platformKey: z.string().min(1) }).strict(),
      handler: (input) =>
        run(z.object({ platformKey: z.string().min(1) }).strict(), input, async (parsed): Promise<Branding> =>
          client.getIntegrationBranding(parsed.platformKey)
        ),
    },
    {
      name: "get_sync_flow_url",
      description:
        "Get a Sync Flow URL with a one time passcode for a commerce and accounting platform pair (GET /config/sync/commerce/{commerceKey}/{accountingKey}/start).",
      method: "GET",
      path: "/config/sync/commerce/{commerceKey}/{accountingKey}/start",
      operationId: "get-sync-flow-url",
      inputSchema: z
        .object({
          commerceKey: z.string().min(1),
          accountingKey: z.string().min(1),
          merchantIdentifier: z.string().optional().describe("Merchant name or Codat company id"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              commerceKey: z.string().min(1),
              accountingKey: z.string().min(1),
              merchantIdentifier: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<SyncFlowUrl> =>
            client.getSyncFlowUrl(parsed.commerceKey, parsed.accountingKey, parsed.merchantIdentifier)
        ),
    },
    {
      name: "list_companies",
      description: "Retrieve a paged list of every company created by the client (GET /meta/companies).",
      method: "GET",
      path: "/meta/companies",
      operationId: "list-companies",
      inputSchema: z.object(pagingShape).strict(),
      handler: (input) =>
        run(z.object(pagingShape).strict(), input, async (parsed): Promise<Companies> => client.listCompanies(parsed)),
    },
    {
      name: "create_company",
      description:
        "Create a Codat company with a commerce partner data connection (POST /meta/companies/sync).",
      method: "POST",
      path: "/meta/companies/sync",
      operationId: "create-company",
      inputSchema: z.object({ name: z.string().min(1) }).strict(),
      handler: (input) =>
        run(createCompanyBody, input, async (parsed): Promise<Company> => client.createCompany(parsed)),
    },
    {
      name: "list_connections",
      description:
        "Retrieve previously created data connections for a company (GET /meta/companies/{companyId}/connections).",
      method: "GET",
      path: "/meta/companies/{companyId}/connections",
      operationId: "list-connections",
      inputSchema: z.object({ companyId: uuid, ...pagingShape }).strict(),
      handler: (input) =>
        run(
          z.object({ companyId: uuid, ...pagingShape }).strict(),
          input,
          async (parsed): Promise<Connections> => client.listConnections(parsed.companyId, parsed)
        ),
    },
    {
      name: "create_connection",
      description: "Create a data connection for a company (POST /meta/companies/{companyId}/connections).",
      method: "POST",
      path: "/meta/companies/{companyId}/connections",
      operationId: "create-connection",
      inputSchema: z.object({ companyId: uuid, body: z.string().optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ companyId: uuid, body: z.string().optional() }).strict(),
          input,
          async (parsed): Promise<Connection> => client.createConnection(parsed.companyId, parsed.body)
        ),
    },
    {
      name: "update_connection",
      description:
        "Update a data connection status (PATCH /meta/companies/{companyId}/connections/{connectionId}).",
      method: "PATCH",
      path: "/meta/companies/{companyId}/connections/{connectionId}",
      operationId: "update-connection",
      inputSchema: z.object({ companyId: uuid, connectionId: uuid, body: updateConnectionBody }).strict(),
      handler: (input) =>
        run(
          z.object({ companyId: uuid, connectionId: uuid, body: updateConnectionBody }).strict(),
          input,
          async (parsed): Promise<Connection> =>
            client.updateConnection(parsed.companyId, parsed.connectionId, parsed.body as UpdateConnection)
        ),
    },
    {
      name: "request_sync_for_date_range",
      description:
        "Run a Commerce sync for an explicit date range (POST /meta/companies/{companyId}/sync/commerce/historic).",
      method: "POST",
      path: "/meta/companies/{companyId}/sync/commerce/historic",
      operationId: "request-sync-for-date-range",
      inputSchema: z.object({ companyId: uuid, body: dateRangeBody }).strict(),
      handler: (input) =>
        run(
          z.object({ companyId: uuid, body: dateRangeBody }).strict(),
          input,
          async (parsed): Promise<SyncSummary> =>
            client.requestSyncForDateRange(parsed.companyId, parsed.body as DateRange)
        ),
    },
    {
      name: "get_sync_status",
      description:
        "Check the sync history and status for a company (GET /meta/companies/{companyId}/sync/commerce/status).",
      method: "GET",
      path: "/meta/companies/{companyId}/sync/commerce/status",
      operationId: "get-sync-status",
      inputSchema: z.object({ companyId: uuid }).strict(),
      handler: (input) =>
        run(z.object({ companyId: uuid }).strict(), input, async (parsed): Promise<void> => {
          await client.getSyncStatus(parsed.companyId);
        }),
    },
    {
      name: "update_visible_accounts_sync_flow",
      description:
        "Update the accounts visible on Sync Flow (PATCH /sync/commerce/config/ui/accounts/platform/{commerceKey}).",
      method: "PATCH",
      path: "/sync/commerce/config/ui/accounts/platform/{commerceKey}",
      operationId: "update-visible-accounts-sync-flow",
      inputSchema: z.object({ commerceKey: uuid, body: visibleAccountsBody }).strict(),
      handler: (input) =>
        run(
          z.object({ commerceKey: uuid, body: visibleAccountsBody }).strict(),
          input,
          async (parsed): Promise<VisibleAccounts> =>
            client.updateVisibleAccountsSyncFlow(parsed.commerceKey, parsed.body as VisibleAccounts)
        ),
    },
    {
      name: "get_config_text_sync_flow",
      description:
        "Retrieve preferences for text fields on Sync Flow (GET /sync/commerce/config/ui/text).",
      method: "GET",
      path: "/sync/commerce/config/ui/text",
      operationId: "get-config-text-sync-flow",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<LocalizationInfo> => client.getConfigTextSyncFlow()),
    },
    {
      name: "update_config_text_sync_flow",
      description: "Update preferences for text fields on Sync Flow (PATCH /sync/commerce/config/ui/text).",
      method: "PATCH",
      path: "/sync/commerce/config/ui/text",
      operationId: "update-config-text-sync-flow",
      inputSchema: z.object({ body: localizationInfoBody }).strict(),
      handler: (input) =>
        run(
          z.object({ body: localizationInfoBody }).strict(),
          input,
          async (parsed): Promise<LocalizationInfo> =>
            client.updateConfigTextSyncFlow(parsed.body as LocalizationInfo)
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
