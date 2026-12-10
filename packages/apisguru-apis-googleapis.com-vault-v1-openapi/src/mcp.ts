import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type Empty,
  type Export,
  type HeldAccount,
  type Hold,
  type JsonObject,
  type ListExportsResponse,
  type ListHeldAccountsResponse,
  type ListHoldsResponse,
  type ListMattersResponse,
  type ListOperationsResponse,
  type ListSavedQueriesResponse,
  type Matter,
  type MatterPermission,
  type Operation,
  type Query,
  type SavedQuery,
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

/** Semantic MCP server exposing every operation of the Google Vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vault-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Quota identifier for the caller."),
};

const querySchema = z
  .object({
    corpus: z.string().optional().describe("The Google Workspace service to search."),
    dataScope: z.string().optional().describe("The data source to search."),
    method: z.string().optional().describe("The entity to search."),
    searchMethod: z.string().optional().describe("Deprecated search method."),
    terms: z.string().optional().describe("Service-specific search operators."),
    startTime: z.string().optional().describe("Start time of the query in GMT."),
    endTime: z.string().optional().describe("End time of the query in GMT."),
    timeZone: z.string().optional().describe("IANA time zone name."),
    accountInfo: z.object({ emails: z.array(z.string()).optional() }).strict().optional(),
    orgUnitInfo: z.object({ orgUnitId: z.string().optional() }).strict().optional(),
    driveOptions: z.record(z.string(), z.unknown()).optional(),
    mailOptions: z.record(z.string(), z.unknown()).optional(),
    calendarOptions: z.record(z.string(), z.unknown()).optional(),
    hangoutsChatInfo: z.record(z.string(), z.unknown()).optional(),
    hangoutsChatOptions: z.record(z.string(), z.unknown()).optional(),
    sharedDriveInfo: z.record(z.string(), z.unknown()).optional(),
    sitesUrlInfo: z.record(z.string(), z.unknown()).optional(),
    teamDriveInfo: z.record(z.string(), z.unknown()).optional(),
    voiceOptions: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const matterPermissionSchema = z
  .object({
    accountId: z.string().optional().describe("Account ID from the Admin SDK."),
    role: z.enum(["ROLE_UNSPECIFIED", "COLLABORATOR", "OWNER"]).optional(),
  })
  .strict();

const matterSchema = z
  .object({
    matterId: z.string().optional().describe("Server-generated matter ID; leave blank on create."),
    name: z.string().optional().describe("Name of the matter."),
    description: z.string().optional().describe("Optional description of the matter."),
    state: z.enum(["STATE_UNSPECIFIED", "OPEN", "CLOSED", "DELETED"]).optional(),
    matterPermissions: z.array(matterPermissionSchema).optional(),
  })
  .strict();

const heldAccountSchema = z
  .object({
    accountId: z.string().optional(),
    email: z.string().optional(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    holdTime: z.string().optional(),
  })
  .strict();

const heldOrgUnitSchema = z
  .object({
    orgUnitId: z.string().optional(),
    holdTime: z.string().optional(),
  })
  .strict();

const holdSchema = z
  .object({
    holdId: z.string().optional(),
    name: z.string().optional(),
    corpus: z
      .enum(["CORPUS_TYPE_UNSPECIFIED", "DRIVE", "MAIL", "GROUPS", "HANGOUTS_CHAT", "VOICE", "CALENDAR"])
      .optional(),
    updateTime: z.string().optional(),
    accounts: z.array(heldAccountSchema).optional(),
    orgUnit: heldOrgUnitSchema.optional(),
    query: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const savedQuerySchema = z
  .object({
    savedQueryId: z.string().optional(),
    matterId: z.string().optional(),
    displayName: z.string().optional(),
    createTime: z.string().optional(),
    query: querySchema.optional(),
  })
  .strict();

const exportSchema = z
  .object({
    id: z.string().optional(),
    matterId: z.string().optional(),
    name: z.string().optional(),
    parentExportId: z.string().optional(),
    createTime: z.string().optional(),
    status: z.enum(["EXPORT_STATUS_UNSPECIFIED", "COMPLETED", "FAILED", "IN_PROGRESS"]).optional(),
    query: querySchema.optional(),
    exportOptions: z.record(z.string(), z.unknown()).optional(),
    cloudStorageSink: z.record(z.string(), z.unknown()).optional(),
    requester: z.object({ displayName: z.string().optional(), email: z.string().optional() }).strict().optional(),
    stats: z
      .object({
        exportedArtifactCount: z.string().optional(),
        sizeInBytes: z.string().optional(),
        totalArtifactCount: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const addHeldAccountsSchema = z
  .object({
    accountIds: z.array(z.string()).optional(),
    emails: z.array(z.string()).optional(),
  })
  .strict();

const removeHeldAccountsSchema = z.object({ accountIds: z.array(z.string()).optional() }).strict();

const addMatterPermissionsSchema = z
  .object({
    ccMe: z.boolean().optional(),
    sendEmails: z.boolean().optional(),
    matterPermission: matterPermissionSchema.optional(),
  })
  .strict();

const removeMatterPermissionsSchema = z.object({ accountId: z.string().optional() }).strict();

const countArtifactsSchema = z
  .object({
    query: querySchema.optional(),
    view: z.enum(["COUNT_RESULT_VIEW_UNSPECIFIED", "TOTAL_COUNT", "ALL"]).optional(),
  })
  .strict();

const matterIdSchema = z.object({ matterId: z.string().min(1).describe("The matter ID.") }).strict();

const matterIdViewSchema = z
  .object({
    matterId: z.string().min(1).describe("The matter ID."),
    view: z.enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional(),
  })
  .strict();

const exportIdSchema = z
  .object({ matterId: z.string().min(1), exportId: z.string().min(1) })
  .strict();

const holdIdSchema = z.object({ matterId: z.string().min(1), holdId: z.string().min(1) }).strict();

const holdIdViewSchema = z
  .object({
    matterId: z.string().min(1),
    holdId: z.string().min(1),
    view: z.enum(["HOLD_VIEW_UNSPECIFIED", "BASIC_HOLD", "FULL_HOLD"]).optional(),
  })
  .strict();

const accountIdSchema = z
  .object({ matterId: z.string().min(1), holdId: z.string().min(1), accountId: z.string().min(1) })
  .strict();

const savedQueryIdSchema = z
  .object({ matterId: z.string().min(1), savedQueryId: z.string().min(1) })
  .strict();

const operationNameSchema = z
  .object({ name: z.string().min(1).describe("The name of the operation resource.") })
  .strict();

function commonParams(input: Record<string, unknown>): CommonParams {
  const out: CommonParams = {};
  const alt = input["alt"];
  if (alt === "json" || alt === "media" || alt === "proto") {
    out["alt"] = alt;
  }
  const fields = input["fields"];
  if (typeof fields === "string") {
    out["fields"] = fields;
  }
  const prettyPrint = input["prettyPrint"];
  if (typeof prettyPrint === "boolean") {
    out["prettyPrint"] = prettyPrint;
  }
  const quotaUser = input["quotaUser"];
  if (typeof quotaUser === "string") {
    out["quotaUser"] = quotaUser;
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "{}" : JSON.stringify(data);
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "matters_list",
      description: "Lists matters the requestor has access to (GET /v1/matters).",
      method: "GET",
      path: "/v1/matters",
      operationId: "vault.matters.list",
      inputSchema: z
        .object({
          ...commonShape,
          pageSize: z.number().int().min(0).optional(),
          pageToken: z.string().optional(),
          state: z.enum(["STATE_UNSPECIFIED", "OPEN", "CLOSED", "DELETED"]).optional(),
          view: z.enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional(),
        })
        .strict(),
      execute: async (input): Promise<ListMattersResponse> =>
        client.listMatters({
          ...commonParams(input),
          pageSize: input.pageSize,
          pageToken: input.pageToken,
          state: input.state,
          view: input.view,
        }),
    }),
    defineTool({
      name: "matters_create",
      description: "Creates a matter with the given name and description (POST /v1/matters).",
      method: "POST",
      path: "/v1/matters",
      operationId: "vault.matters.create",
      inputSchema: z.object({ ...commonShape, ...matterSchema.omit({ matterId: true }).shape }).strict(),
      execute: async (input): Promise<Matter> =>
        client.createMatter(
          {
            name: input.name,
            description: input.description,
            state: input.state,
            matterPermissions: input.matterPermissions,
          },
          commonParams(input)
        ),
    }),
    defineTool({
      name: "matters_delete",
      description: "Deletes the specified matter (DELETE /v1/matters/{matterId}).",
      method: "DELETE",
      path: "/v1/matters/{matterId}",
      operationId: "vault.matters.delete",
      inputSchema: z.object({ ...commonShape, ...matterIdSchema.shape }).strict(),
      execute: async (input): Promise<Matter> => client.deleteMatter(input.matterId, commonParams(input)),
    }),
    defineTool({
      name: "matters_get",
      description: "Gets the specified matter (GET /v1/matters/{matterId}).",
      method: "GET",
      path: "/v1/matters/{matterId}",
      operationId: "vault.matters.get",
      inputSchema: z.object({ ...commonShape, ...matterIdViewSchema.shape }).strict(),
      execute: async (input): Promise<Matter> =>
        client.getMatter(input.matterId, { ...commonParams(input), view: input.view }),
    }),
    defineTool({
      name: "matters_update",
      description: "Updates the name and description of a matter (PUT /v1/matters/{matterId}).",
      method: "PUT",
      path: "/v1/matters/{matterId}",
      operationId: "vault.matters.update",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1).describe("The matter ID."),
          ...matterSchema.omit({ matterId: true }).shape,
        })
        .strict(),
      execute: async (input): Promise<Matter> =>
        client.updateMatter(
          input.matterId,
          {
            name: input.name,
            description: input.description,
            state: input.state,
            matterPermissions: input.matterPermissions,
          },
          commonParams(input)
        ),
    }),
    defineTool({
      name: "matters_exports_list",
      description: "Lists details about the exports in the specified matter (GET /v1/matters/{matterId}/exports).",
      method: "GET",
      path: "/v1/matters/{matterId}/exports",
      operationId: "vault.matters.exports.list",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          pageSize: z.number().int().min(0).optional(),
          pageToken: z.string().optional(),
        })
        .strict(),
      execute: async (input): Promise<ListExportsResponse> =>
        client.listExports(input.matterId, {
          ...commonParams(input),
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "matters_exports_create",
      description: "Creates an export in a matter (POST /v1/matters/{matterId}/exports).",
      method: "POST",
      path: "/v1/matters/{matterId}/exports",
      operationId: "vault.matters.exports.create",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          ...exportSchema.omit({ matterId: true }).shape,
        })
        .strict(),
      execute: async (input): Promise<Export> => {
        const body: Export = {
          name: input.name,
          query: input.query,
          exportOptions: input.exportOptions,
          cloudStorageSink: input.cloudStorageSink,
          requester: input.requester,
          stats: input.stats,
        };
        return client.createExport(input.matterId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_exports_delete",
      description: "Deletes an export (DELETE /v1/matters/{matterId}/exports/{exportId}).",
      method: "DELETE",
      path: "/v1/matters/{matterId}/exports/{exportId}",
      operationId: "vault.matters.exports.delete",
      inputSchema: z.object({ ...commonShape, ...exportIdSchema.shape }).strict(),
      execute: async (input): Promise<Empty> =>
        client.deleteExport(input.matterId, input.exportId, commonParams(input)),
    }),
    defineTool({
      name: "matters_exports_get",
      description: "Gets an export (GET /v1/matters/{matterId}/exports/{exportId}).",
      method: "GET",
      path: "/v1/matters/{matterId}/exports/{exportId}",
      operationId: "vault.matters.exports.get",
      inputSchema: z.object({ ...commonShape, ...exportIdSchema.shape }).strict(),
      execute: async (input): Promise<Export> =>
        client.getExport(input.matterId, input.exportId, commonParams(input)),
    }),
    defineTool({
      name: "matters_holds_list",
      description: "Lists the holds in a matter (GET /v1/matters/{matterId}/holds).",
      method: "GET",
      path: "/v1/matters/{matterId}/holds",
      operationId: "vault.matters.holds.list",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          pageSize: z.number().int().min(0).optional(),
          pageToken: z.string().optional(),
          view: z.enum(["HOLD_VIEW_UNSPECIFIED", "BASIC_HOLD", "FULL_HOLD"]).optional(),
        })
        .strict(),
      execute: async (input): Promise<ListHoldsResponse> =>
        client.listHolds(input.matterId, {
          ...commonParams(input),
          pageSize: input.pageSize,
          pageToken: input.pageToken,
          view: input.view,
        }),
    }),
    defineTool({
      name: "matters_holds_create",
      description: "Creates a hold in the specified matter (POST /v1/matters/{matterId}/holds).",
      method: "POST",
      path: "/v1/matters/{matterId}/holds",
      operationId: "vault.matters.holds.create",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          ...holdSchema.omit({ holdId: true }).shape,
        })
        .strict(),
      execute: async (input): Promise<Hold> => {
        const body: Hold = {
          name: input.name,
          corpus: input.corpus,
          accounts: input.accounts,
          orgUnit: input.orgUnit,
          query: input.query,
        };
        return client.createHold(input.matterId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_holds_delete",
      description: "Removes the specified hold (DELETE /v1/matters/{matterId}/holds/{holdId}).",
      method: "DELETE",
      path: "/v1/matters/{matterId}/holds/{holdId}",
      operationId: "vault.matters.holds.delete",
      inputSchema: z.object({ ...commonShape, ...holdIdSchema.shape }).strict(),
      execute: async (input): Promise<Empty> =>
        client.deleteHold(input.matterId, input.holdId, commonParams(input)),
    }),
    defineTool({
      name: "matters_holds_get",
      description: "Gets the specified hold (GET /v1/matters/{matterId}/holds/{holdId}).",
      method: "GET",
      path: "/v1/matters/{matterId}/holds/{holdId}",
      operationId: "vault.matters.holds.get",
      inputSchema: z.object({ ...commonShape, ...holdIdViewSchema.shape }).strict(),
      execute: async (input): Promise<Hold> =>
        client.getHold(input.matterId, input.holdId, { ...commonParams(input), view: input.view }),
    }),
    defineTool({
      name: "matters_holds_update",
      description: "Updates the scope and query of a hold (PUT /v1/matters/{matterId}/holds/{holdId}).",
      method: "PUT",
      path: "/v1/matters/{matterId}/holds/{holdId}",
      operationId: "vault.matters.holds.update",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          holdId: z.string().min(1),
          ...holdSchema.omit({ holdId: true }).shape,
        })
        .strict(),
      execute: async (input): Promise<Hold> => {
        const body: Hold = {
          holdId: input.holdId,
          name: input.name,
          corpus: input.corpus,
          accounts: input.accounts,
          orgUnit: input.orgUnit,
          query: input.query,
        };
        return client.updateHold(input.matterId, input.holdId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_holds_accounts_list",
      description: "Lists the accounts covered by a hold (GET /v1/matters/{matterId}/holds/{holdId}/accounts).",
      method: "GET",
      path: "/v1/matters/{matterId}/holds/{holdId}/accounts",
      operationId: "vault.matters.holds.accounts.list",
      inputSchema: z.object({ ...commonShape, ...holdIdSchema.shape }).strict(),
      execute: async (input): Promise<ListHeldAccountsResponse> =>
        client.listHeldAccounts(input.matterId, input.holdId, commonParams(input)),
    }),
    defineTool({
      name: "matters_holds_accounts_create",
      description: "Adds an account to a hold (POST /v1/matters/{matterId}/holds/{holdId}/accounts).",
      method: "POST",
      path: "/v1/matters/{matterId}/holds/{holdId}/accounts",
      operationId: "vault.matters.holds.accounts.create",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          holdId: z.string().min(1),
          ...heldAccountSchema.shape,
        })
        .strict(),
      execute: async (input): Promise<HeldAccount> => {
        const body: HeldAccount = { accountId: input.accountId, email: input.email };
        return client.createHeldAccount(input.matterId, input.holdId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_holds_accounts_delete",
      description: "Removes an account from a hold (DELETE /v1/matters/{matterId}/holds/{holdId}/accounts/{accountId}).",
      method: "DELETE",
      path: "/v1/matters/{matterId}/holds/{holdId}/accounts/{accountId}",
      operationId: "vault.matters.holds.accounts.delete",
      inputSchema: z.object({ ...commonShape, ...accountIdSchema.shape }).strict(),
      execute: async (input): Promise<Empty> =>
        client.deleteHeldAccount(input.matterId, input.holdId, input.accountId, commonParams(input)),
    }),
    defineTool({
      name: "matters_holds_addHeldAccounts",
      description: "Adds accounts to a hold (POST /v1/matters/{matterId}/holds/{holdId}:addHeldAccounts).",
      method: "POST",
      path: "/v1/matters/{matterId}/holds/{holdId}:addHeldAccounts",
      operationId: "vault.matters.holds.addHeldAccounts",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          holdId: z.string().min(1),
          ...addHeldAccountsSchema.shape,
        })
        .strict(),
      execute: async (input): Promise<JsonObject> => {
        const body: JsonObject = { accountIds: input.accountIds, emails: input.emails };
        return client.addHeldAccounts(input.matterId, input.holdId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_holds_removeHeldAccounts",
      description: "Removes accounts from a hold (POST /v1/matters/{matterId}/holds/{holdId}:removeHeldAccounts).",
      method: "POST",
      path: "/v1/matters/{matterId}/holds/{holdId}:removeHeldAccounts",
      operationId: "vault.matters.holds.removeHeldAccounts",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          holdId: z.string().min(1),
          ...removeHeldAccountsSchema.shape,
        })
        .strict(),
      execute: async (input): Promise<JsonObject> => {
        const body: JsonObject = { accountIds: input.accountIds };
        return client.removeHeldAccounts(input.matterId, input.holdId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_savedQueries_list",
      description: "Lists the saved queries in a matter (GET /v1/matters/{matterId}/savedQueries).",
      method: "GET",
      path: "/v1/matters/{matterId}/savedQueries",
      operationId: "vault.matters.savedQueries.list",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          pageSize: z.number().int().min(0).optional(),
          pageToken: z.string().optional(),
        })
        .strict(),
      execute: async (input): Promise<ListSavedQueriesResponse> =>
        client.listSavedQueries(input.matterId, {
          ...commonParams(input),
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "matters_savedQueries_create",
      description: "Creates a saved query (POST /v1/matters/{matterId}/savedQueries).",
      method: "POST",
      path: "/v1/matters/{matterId}/savedQueries",
      operationId: "vault.matters.savedQueries.create",
      inputSchema: z
        .object({
          ...commonShape,
          matterId: z.string().min(1),
          ...savedQuerySchema.omit({ matterId: true }).shape,
        })
        .strict(),
      execute: async (input): Promise<SavedQuery> => {
        const body: SavedQuery = {
          displayName: input.displayName,
          query: input.query,
          savedQueryId: input.savedQueryId,
        };
        return client.createSavedQuery(input.matterId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_savedQueries_delete",
      description: "Deletes the specified saved query (DELETE /v1/matters/{matterId}/savedQueries/{savedQueryId}).",
      method: "DELETE",
      path: "/v1/matters/{matterId}/savedQueries/{savedQueryId}",
      operationId: "vault.matters.savedQueries.delete",
      inputSchema: z.object({ ...commonShape, ...savedQueryIdSchema.shape }).strict(),
      execute: async (input): Promise<Empty> =>
        client.deleteSavedQuery(input.matterId, input.savedQueryId, commonParams(input)),
    }),
    defineTool({
      name: "matters_savedQueries_get",
      description: "Retrieves the specified saved query (GET /v1/matters/{matterId}/savedQueries/{savedQueryId}).",
      method: "GET",
      path: "/v1/matters/{matterId}/savedQueries/{savedQueryId}",
      operationId: "vault.matters.savedQueries.get",
      inputSchema: z.object({ ...commonShape, ...savedQueryIdSchema.shape }).strict(),
      execute: async (input): Promise<SavedQuery> =>
        client.getSavedQuery(input.matterId, input.savedQueryId, commonParams(input)),
    }),
    defineTool({
      name: "matters_addPermissions",
      description: "Adds an account as a matter collaborator (POST /v1/matters/{matterId}:addPermissions).",
      method: "POST",
      path: "/v1/matters/{matterId}:addPermissions",
      operationId: "vault.matters.addPermissions",
      inputSchema: z
        .object({ ...commonShape, matterId: z.string().min(1), ...addMatterPermissionsSchema.shape })
        .strict(),
      execute: async (input): Promise<MatterPermission> => {
        const body: JsonObject = {
          ccMe: input.ccMe,
          sendEmails: input.sendEmails,
          matterPermission: input.matterPermission,
        };
        return client.addMatterPermissions(input.matterId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_close",
      description: "Closes the specified matter (POST /v1/matters/{matterId}:close).",
      method: "POST",
      path: "/v1/matters/{matterId}:close",
      operationId: "vault.matters.close",
      inputSchema: z.object({ ...commonShape, ...matterIdSchema.shape }).strict(),
      execute: async (input) => client.closeMatter(input.matterId, commonParams(input)),
    }),
    defineTool({
      name: "matters_count",
      description: "Counts the accounts processed by the specified query (POST /v1/matters/{matterId}:count).",
      method: "POST",
      path: "/v1/matters/{matterId}:count",
      operationId: "vault.matters.count",
      inputSchema: z.object({ ...commonShape, matterId: z.string().min(1), ...countArtifactsSchema.shape }).strict(),
      execute: async (input): Promise<Operation> => {
        const body: JsonObject = { query: input.query, view: input.view };
        return client.countMatter(input.matterId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_removePermissions",
      description: "Removes an account as a matter collaborator (POST /v1/matters/{matterId}:removePermissions).",
      method: "POST",
      path: "/v1/matters/{matterId}:removePermissions",
      operationId: "vault.matters.removePermissions",
      inputSchema: z
        .object({ ...commonShape, matterId: z.string().min(1), ...removeMatterPermissionsSchema.shape })
        .strict(),
      execute: async (input): Promise<Empty> => {
        const body: JsonObject = { accountId: input.accountId };
        return client.removeMatterPermissions(input.matterId, body, commonParams(input));
      },
    }),
    defineTool({
      name: "matters_reopen",
      description: "Reopens the specified matter (POST /v1/matters/{matterId}:reopen).",
      method: "POST",
      path: "/v1/matters/{matterId}:reopen",
      operationId: "vault.matters.reopen",
      inputSchema: z.object({ ...commonShape, ...matterIdSchema.shape }).strict(),
      execute: async (input) => client.reopenMatter(input.matterId, commonParams(input)),
    }),
    defineTool({
      name: "matters_undelete",
      description: "Undeletes the specified matter (POST /v1/matters/{matterId}:undelete).",
      method: "POST",
      path: "/v1/matters/{matterId}:undelete",
      operationId: "vault.matters.undelete",
      inputSchema: z.object({ ...commonShape, ...matterIdSchema.shape }).strict(),
      execute: async (input): Promise<Matter> => client.undeleteMatter(input.matterId, commonParams(input)),
    }),
    defineTool({
      name: "operations_delete",
      description: "Deletes a long-running operation (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "vault.operations.delete",
      inputSchema: z.object({ ...commonShape, ...operationNameSchema.shape }).strict(),
      execute: async (input): Promise<Empty> => client.deleteOperation(input.name, commonParams(input)),
    }),
    defineTool({
      name: "operations_list",
      description: "Lists operations that match the specified filter (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "vault.operations.list",
      inputSchema: z
        .object({
          ...commonShape,
          name: z.string().min(1),
          filter: z.string().optional(),
          pageSize: z.number().int().min(0).optional(),
          pageToken: z.string().optional(),
        })
        .strict(),
      execute: async (input): Promise<ListOperationsResponse> =>
        client.listOperations(input.name, {
          ...commonParams(input),
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "operations_cancel",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "vault.operations.cancel",
      inputSchema: z.object({ ...commonShape, ...operationNameSchema.shape }).strict(),
      execute: async (input): Promise<Empty> => client.cancelOperation(input.name, commonParams(input)),
    }),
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

export type { ClientOptions, Query };
