import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Real-time Bidding API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-realtimebidding-v1-openapi";
const SERVER_VERSION = "0.0.1";

const viewSchema = z.enum(["CREATIVE_VIEW_UNSPECIFIED", "SERVING_DECISION_ONLY", "FULL"]);
const bodySchema = z.record(z.string(), z.unknown());

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().min(1).optional().describe("Opaque quota bucket string"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const commonSchema = z.object(commonShape);
type CommonInput = z.infer<typeof commonSchema>;

const pageShape = {
  pageSize: z.number().int().positive().optional().describe("Maximum results per page"),
  pageToken: z.string().min(1).optional().describe("Continuation page token"),
};

const nameShape = { name: z.string().min(1).describe("Resource name") };
const parentShape = { parent: z.string().min(1).describe("Parent resource name") };
const pretargetingShape = {
  pretargetingConfig: z.string().min(1).describe("Pretargeting configuration resource name"),
};
const bodyShape = { body: bodySchema.optional().describe("Request payload") };

const listBiddersSchema = z.object({ ...commonShape, ...pageShape }).strict();
const listBuyersSchema = z.object({ ...commonShape, ...pageShape }).strict();
const deletePretargetingSchema = z.object({ ...commonShape, ...nameShape }).strict();
const getUserListSchema = z
  .object({
    ...commonShape,
    ...nameShape,
    view: viewSchema.optional().describe("Amount of information included in the response"),
  })
  .strict();
const patchCreativeSchema = z
  .object({
    ...commonShape,
    ...nameShape,
    updateMask: z.string().min(1).optional().describe("Field mask for partial updates"),
    ...bodyShape,
  })
  .strict();
const updateUserListSchema = z.object({ ...commonShape, ...nameShape, ...bodyShape }).strict();
const activatePretargetingSchema = z.object({ ...commonShape, ...nameShape, ...bodyShape }).strict();
const closeUserListSchema = z.object({ ...commonShape, ...nameShape, ...bodyShape }).strict();
const getRemarketingTagSchema = z.object({ ...commonShape, ...nameShape }).strict();
const openUserListSchema = z.object({ ...commonShape, ...nameShape, ...bodyShape }).strict();
const suspendPretargetingSchema = z.object({ ...commonShape, ...nameShape, ...bodyShape }).strict();
const listCreativesSchema = z
  .object({
    ...commonShape,
    ...parentShape,
    ...pageShape,
    filter: z.string().min(1).optional().describe("Creative filter expression"),
    view: viewSchema.optional().describe("Amount of information included in the response"),
  })
  .strict();
const createCreativeSchema = z.object({ ...commonShape, ...parentShape, ...bodyShape }).strict();
const watchCreativesSchema = z.object({ ...commonShape, ...parentShape, ...bodyShape }).strict();
const listEndpointsSchema = z.object({ ...commonShape, ...parentShape, ...pageShape }).strict();
const listPretargetingSchema = z.object({ ...commonShape, ...parentShape, ...pageShape }).strict();
const createPretargetingSchema = z.object({ ...commonShape, ...parentShape, ...bodyShape }).strict();
const listPublisherConnectionsSchema = z
  .object({
    ...commonShape,
    ...parentShape,
    ...pageShape,
    filter: z.string().min(1).optional().describe("Publisher connection filter expression"),
    orderBy: z.string().min(1).optional().describe("Sort order specification"),
  })
  .strict();
const batchApproveSchema = z.object({ ...commonShape, ...parentShape, ...bodyShape }).strict();
const batchRejectSchema = z.object({ ...commonShape, ...parentShape, ...bodyShape }).strict();
const listUserListsSchema = z.object({ ...commonShape, ...parentShape, ...pageShape }).strict();
const createUserListSchema = z.object({ ...commonShape, ...parentShape, ...bodyShape }).strict();
const pretargetingOpSchema = z.object({ ...commonShape, ...pretargetingShape, ...bodyShape }).strict();

const addTargetedAppsSchema = pretargetingOpSchema;
const addTargetedPublishersSchema = pretargetingOpSchema;
const addTargetedSitesSchema = pretargetingOpSchema;
const removeTargetedAppsSchema = pretargetingOpSchema;
const removeTargetedPublishersSchema = pretargetingOpSchema;
const removeTargetedSitesSchema = pretargetingOpSchema;

function commonParams(p: CommonInput): CommonParams {
  return {
    xgafv: p.xgafv,
    accessToken: p.accessToken,
    alt: p.alt,
    callback: p.callback,
    fields: p.fields,
    key: p.key,
    oauthToken: p.oauthToken,
    prettyPrint: p.prettyPrint,
    quotaUser: p.quotaUser,
    uploadProtocol: p.uploadProtocol,
    uploadType: p.uploadType,
  };
}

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

async function run<Out>(
  schema: { parse: (input: unknown) => Out },
  input: unknown,
  execute: (parsed: Out) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: Out;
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
      name: "bidders_list",
      description: "Lists all the bidder accounts that belong to the caller (GET /v1/bidders).",
      method: "GET",
      path: "/v1/bidders",
      operationId: "realtimebidding.bidders.list",
      inputSchema: listBiddersSchema,
      handler: (input) =>
        run(listBiddersSchema, input, (p) =>
          client.biddersList({ ...commonParams(p), pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "buyers_list",
      description: "Lists all buyer account information the caller may manage (GET /v1/buyers).",
      method: "GET",
      path: "/v1/buyers",
      operationId: "realtimebidding.buyers.list",
      inputSchema: listBuyersSchema,
      handler: (input) =>
        run(listBuyersSchema, input, (p) =>
          client.buyersList({ ...commonParams(p), pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "pretargeting_configs_delete",
      description: "Deletes a pretargeting configuration (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "realtimebidding.bidders.pretargetingConfigs.delete",
      inputSchema: deletePretargetingSchema,
      handler: (input) =>
        run(deletePretargetingSchema, input, (p) =>
          client.pretargetingConfigsDelete({ ...commonParams(p), name: p.name })
        ),
    },
    {
      name: "user_lists_get",
      description: "Gets a user list by its name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "realtimebidding.buyers.userLists.get",
      inputSchema: getUserListSchema,
      handler: (input) =>
        run(getUserListSchema, input, (p) =>
          client.userListsGet({ ...commonParams(p), name: p.name, view: p.view })
        ),
    },
    {
      name: "creatives_patch",
      description: "Updates a creative in place (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "realtimebidding.buyers.creatives.patch",
      inputSchema: patchCreativeSchema,
      handler: (input) =>
        run(patchCreativeSchema, input, (p) =>
          client.creativesPatch({
            ...commonParams(p),
            name: p.name,
            updateMask: p.updateMask,
            body: p.body,
          })
        ),
    },
    {
      name: "user_lists_update",
      description: "Updates the given user list (PUT /v1/{name}).",
      method: "PUT",
      path: "/v1/{name}",
      operationId: "realtimebidding.buyers.userLists.update",
      inputSchema: updateUserListSchema,
      handler: (input) =>
        run(updateUserListSchema, input, (p) =>
          client.userListsUpdate({ ...commonParams(p), name: p.name, body: p.body })
        ),
    },
    {
      name: "pretargeting_configs_activate",
      description: "Activates a pretargeting configuration (POST /v1/{name}:activate).",
      method: "POST",
      path: "/v1/{name}:activate",
      operationId: "realtimebidding.bidders.pretargetingConfigs.activate",
      inputSchema: activatePretargetingSchema,
      handler: (input) =>
        run(activatePretargetingSchema, input, (p) =>
          client.pretargetingConfigsActivate({ ...commonParams(p), name: p.name, body: p.body })
        ),
    },
    {
      name: "user_lists_close",
      description: "Changes the status of a user list to CLOSED (POST /v1/{name}:close).",
      method: "POST",
      path: "/v1/{name}:close",
      operationId: "realtimebidding.buyers.userLists.close",
      inputSchema: closeUserListSchema,
      handler: (input) =>
        run(closeUserListSchema, input, (p) =>
          client.userListsClose({ ...commonParams(p), name: p.name, body: p.body })
        ),
    },
    {
      name: "user_lists_get_remarketing_tag",
      description: "Gets the remarketing tag for a buyer or user list (GET /v1/{name}:getRemarketingTag).",
      method: "GET",
      path: "/v1/{name}:getRemarketingTag",
      operationId: "realtimebidding.buyers.userLists.getRemarketingTag",
      inputSchema: getRemarketingTagSchema,
      handler: (input) =>
        run(getRemarketingTagSchema, input, (p) =>
          client.userListsGetRemarketingTag({ ...commonParams(p), name: p.name })
        ),
    },
    {
      name: "user_lists_open",
      description: "Changes the status of a user list to OPEN (POST /v1/{name}:open).",
      method: "POST",
      path: "/v1/{name}:open",
      operationId: "realtimebidding.buyers.userLists.open",
      inputSchema: openUserListSchema,
      handler: (input) =>
        run(openUserListSchema, input, (p) =>
          client.userListsOpen({ ...commonParams(p), name: p.name, body: p.body })
        ),
    },
    {
      name: "pretargeting_configs_suspend",
      description: "Suspends a pretargeting configuration (POST /v1/{name}:suspend).",
      method: "POST",
      path: "/v1/{name}:suspend",
      operationId: "realtimebidding.bidders.pretargetingConfigs.suspend",
      inputSchema: suspendPretargetingSchema,
      handler: (input) =>
        run(suspendPretargetingSchema, input, (p) =>
          client.pretargetingConfigsSuspend({ ...commonParams(p), name: p.name, body: p.body })
        ),
    },
    {
      name: "creatives_list",
      description: "Lists creatives under a buyer or bidder (GET /v1/{parent}/creatives).",
      method: "GET",
      path: "/v1/{parent}/creatives",
      operationId: "realtimebidding.buyers.creatives.list",
      inputSchema: listCreativesSchema,
      handler: (input) =>
        run(listCreativesSchema, input, (p) =>
          client.creativesList({
            ...commonParams(p),
            parent: p.parent,
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            view: p.view,
          })
        ),
    },
    {
      name: "creatives_create",
      description: "Creates a creative under a buyer (POST /v1/{parent}/creatives).",
      method: "POST",
      path: "/v1/{parent}/creatives",
      operationId: "realtimebidding.buyers.creatives.create",
      inputSchema: createCreativeSchema,
      handler: (input) =>
        run(createCreativeSchema, input, (p) =>
          client.creativesCreate({ ...commonParams(p), parent: p.parent, body: p.body })
        ),
    },
    {
      name: "bidders_creatives_watch",
      description: "Watches all creatives pertaining to a bidder (POST /v1/{parent}/creatives:watch).",
      method: "POST",
      path: "/v1/{parent}/creatives:watch",
      operationId: "realtimebidding.bidders.creatives.watch",
      inputSchema: watchCreativesSchema,
      handler: (input) =>
        run(watchCreativesSchema, input, (p) =>
          client.biddersCreativesWatch({ ...commonParams(p), parent: p.parent, body: p.body })
        ),
    },
    {
      name: "endpoints_list",
      description: "Lists all the bidder's endpoints (GET /v1/{parent}/endpoints).",
      method: "GET",
      path: "/v1/{parent}/endpoints",
      operationId: "realtimebidding.bidders.endpoints.list",
      inputSchema: listEndpointsSchema,
      handler: (input) =>
        run(listEndpointsSchema, input, (p) =>
          client.endpointsList({ ...commonParams(p), parent: p.parent, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "pretargeting_configs_list",
      description: "Lists all pretargeting configurations for a bidder (GET /v1/{parent}/pretargetingConfigs).",
      method: "GET",
      path: "/v1/{parent}/pretargetingConfigs",
      operationId: "realtimebidding.bidders.pretargetingConfigs.list",
      inputSchema: listPretargetingSchema,
      handler: (input) =>
        run(listPretargetingSchema, input, (p) =>
          client.pretargetingConfigsList({
            ...commonParams(p),
            parent: p.parent,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "pretargeting_configs_create",
      description: "Creates a pretargeting configuration (POST /v1/{parent}/pretargetingConfigs).",
      method: "POST",
      path: "/v1/{parent}/pretargetingConfigs",
      operationId: "realtimebidding.bidders.pretargetingConfigs.create",
      inputSchema: createPretargetingSchema,
      handler: (input) =>
        run(createPretargetingSchema, input, (p) =>
          client.pretargetingConfigsCreate({ ...commonParams(p), parent: p.parent, body: p.body })
        ),
    },
    {
      name: "publisher_connections_list",
      description: "Lists publisher connections for a bidder (GET /v1/{parent}/publisherConnections).",
      method: "GET",
      path: "/v1/{parent}/publisherConnections",
      operationId: "realtimebidding.bidders.publisherConnections.list",
      inputSchema: listPublisherConnectionsSchema,
      handler: (input) =>
        run(listPublisherConnectionsSchema, input, (p) =>
          client.publisherConnectionsList({
            ...commonParams(p),
            parent: p.parent,
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "publisher_connections_batch_approve",
      description: "Batch approves publisher connections (POST /v1/{parent}/publisherConnections:batchApprove).",
      method: "POST",
      path: "/v1/{parent}/publisherConnections:batchApprove",
      operationId: "realtimebidding.bidders.publisherConnections.batchApprove",
      inputSchema: batchApproveSchema,
      handler: (input) =>
        run(batchApproveSchema, input, (p) =>
          client.publisherConnectionsBatchApprove({ ...commonParams(p), parent: p.parent, body: p.body })
        ),
    },
    {
      name: "publisher_connections_batch_reject",
      description: "Batch rejects publisher connections (POST /v1/{parent}/publisherConnections:batchReject).",
      method: "POST",
      path: "/v1/{parent}/publisherConnections:batchReject",
      operationId: "realtimebidding.bidders.publisherConnections.batchReject",
      inputSchema: batchRejectSchema,
      handler: (input) =>
        run(batchRejectSchema, input, (p) =>
          client.publisherConnectionsBatchReject({ ...commonParams(p), parent: p.parent, body: p.body })
        ),
    },
    {
      name: "user_lists_list",
      description: "Lists the user lists visible to the caller (GET /v1/{parent}/userLists).",
      method: "GET",
      path: "/v1/{parent}/userLists",
      operationId: "realtimebidding.buyers.userLists.list",
      inputSchema: listUserListsSchema,
      handler: (input) =>
        run(listUserListsSchema, input, (p) =>
          client.userListsList({ ...commonParams(p), parent: p.parent, pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "user_lists_create",
      description: "Creates a new user list (POST /v1/{parent}/userLists).",
      method: "POST",
      path: "/v1/{parent}/userLists",
      operationId: "realtimebidding.buyers.userLists.create",
      inputSchema: createUserListSchema,
      handler: (input) =>
        run(createUserListSchema, input, (p) =>
          client.userListsCreate({ ...commonParams(p), parent: p.parent, body: p.body })
        ),
    },
    {
      name: "pretargeting_configs_add_targeted_apps",
      description: "Adds targeted apps to a pretargeting configuration (POST /v1/{pretargetingConfig}:addTargetedApps).",
      method: "POST",
      path: "/v1/{pretargetingConfig}:addTargetedApps",
      operationId: "realtimebidding.bidders.pretargetingConfigs.addTargetedApps",
      inputSchema: addTargetedAppsSchema,
      handler: (input) =>
        run(addTargetedAppsSchema, input, (p) =>
          client.pretargetingConfigsAddTargetedApps({
            ...commonParams(p),
            pretargetingConfig: p.pretargetingConfig,
            body: p.body,
          })
        ),
    },
    {
      name: "pretargeting_configs_add_targeted_publishers",
      description:
        "Adds targeted publishers to a pretargeting configuration (POST /v1/{pretargetingConfig}:addTargetedPublishers).",
      method: "POST",
      path: "/v1/{pretargetingConfig}:addTargetedPublishers",
      operationId: "realtimebidding.bidders.pretargetingConfigs.addTargetedPublishers",
      inputSchema: addTargetedPublishersSchema,
      handler: (input) =>
        run(addTargetedPublishersSchema, input, (p) =>
          client.pretargetingConfigsAddTargetedPublishers({
            ...commonParams(p),
            pretargetingConfig: p.pretargetingConfig,
            body: p.body,
          })
        ),
    },
    {
      name: "pretargeting_configs_add_targeted_sites",
      description: "Adds targeted sites to a pretargeting configuration (POST /v1/{pretargetingConfig}:addTargetedSites).",
      method: "POST",
      path: "/v1/{pretargetingConfig}:addTargetedSites",
      operationId: "realtimebidding.bidders.pretargetingConfigs.addTargetedSites",
      inputSchema: addTargetedSitesSchema,
      handler: (input) =>
        run(addTargetedSitesSchema, input, (p) =>
          client.pretargetingConfigsAddTargetedSites({
            ...commonParams(p),
            pretargetingConfig: p.pretargetingConfig,
            body: p.body,
          })
        ),
    },
    {
      name: "pretargeting_configs_remove_targeted_apps",
      description:
        "Removes targeted apps from a pretargeting configuration (POST /v1/{pretargetingConfig}:removeTargetedApps).",
      method: "POST",
      path: "/v1/{pretargetingConfig}:removeTargetedApps",
      operationId: "realtimebidding.bidders.pretargetingConfigs.removeTargetedApps",
      inputSchema: removeTargetedAppsSchema,
      handler: (input) =>
        run(removeTargetedAppsSchema, input, (p) =>
          client.pretargetingConfigsRemoveTargetedApps({
            ...commonParams(p),
            pretargetingConfig: p.pretargetingConfig,
            body: p.body,
          })
        ),
    },
    {
      name: "pretargeting_configs_remove_targeted_publishers",
      description:
        "Removes targeted publishers from a pretargeting configuration (POST /v1/{pretargetingConfig}:removeTargetedPublishers).",
      method: "POST",
      path: "/v1/{pretargetingConfig}:removeTargetedPublishers",
      operationId: "realtimebidding.bidders.pretargetingConfigs.removeTargetedPublishers",
      inputSchema: removeTargetedPublishersSchema,
      handler: (input) =>
        run(removeTargetedPublishersSchema, input, (p) =>
          client.pretargetingConfigsRemoveTargetedPublishers({
            ...commonParams(p),
            pretargetingConfig: p.pretargetingConfig,
            body: p.body,
          })
        ),
    },
    {
      name: "pretargeting_configs_remove_targeted_sites",
      description:
        "Removes targeted sites from a pretargeting configuration (POST /v1/{pretargetingConfig}:removeTargetedSites).",
      method: "POST",
      path: "/v1/{pretargetingConfig}:removeTargetedSites",
      operationId: "realtimebidding.bidders.pretargetingConfigs.removeTargetedSites",
      inputSchema: removeTargetedSitesSchema,
      handler: (input) =>
        run(removeTargetedSitesSchema, input, (p) =>
          client.pretargetingConfigsRemoveTargetedSites({
            ...commonParams(p),
            pretargetingConfig: p.pretargetingConfig,
            body: p.body,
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
