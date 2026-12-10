/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * BeyondCorp API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link BeyondCorpClient}.
 */
import { z } from "zod";
import { BeyondCorpClient, type QueryParams } from "./client";

/** A single MCP tool exposing one BeyondCorp operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BeyondCorpClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: BeyondCorpClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: BeyondCorpClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

/** Collects the defined scalar values of a validated input into query params. */
function toQuery(input: Record<string, unknown>): QueryParams {
  const out: QueryParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Splits a validated input into its named path parameter and the remaining query params. */
function split(input: Record<string, unknown>, key: string): { value: string; query: QueryParams } {
  const raw = input[key];
  const rest: Record<string, unknown> = { ...input };
  delete rest[key];
  return { value: String(raw), query: toQuery(rest) };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Google Cloud resource name, for example projects/p/locations/l/appConnectors/c");

const parentName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Parent resource, for example projects/{project_id}/locations/{location_id}");

/**
 * Standard Google API system query parameters, as declared by the
 * `components.parameters` block of the OpenAPI document.
 */
const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const pageSizeQuery = z.number().int().positive().optional().describe("Maximum number of results to return.");
const pageTokenQuery = z.string().optional().describe("Page token from a previous response.");
const filterQuery = z.string().optional().describe("Filter expression constraining the listing.");
const orderByQuery = z.string().optional().describe("Ordering of the results.");

const labelsSchema = z.record(z.string(), z.string()).describe("Resource labels as key/value pairs.");

const jsonMapSchema = z.record(z.string(), z.unknown()).describe("Free-form JSON object.");

/** Recursive resource health info, matching GoogleCloudBeyondcorpAppconnectorsV1ResourceInfo. */
const resourceInfoSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      id: z.string().optional(),
      status: z
        .enum(["HEALTH_STATUS_UNSPECIFIED", "HEALTHY", "UNHEALTHY", "UNRESPONSIVE", "DEGRADED"])
        .optional(),
      resource: jsonMapSchema.optional(),
      time: z.string().optional(),
      sub: z.array(resourceInfoSchema).optional(),
    })
    .strict()
);

const principalInfoSchema = z
  .object({
    serviceAccount: z.object({ email: z.string().optional() }).strict().optional(),
  })
  .strict();

const appConnectorBodySchema = z
  .object({
    name: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    displayName: z.string().max(64).optional(),
    labels: labelsSchema.optional(),
    principalInfo: principalInfoSchema.optional(),
    resourceInfo: resourceInfoSchema.optional(),
    state: z
      .enum(["STATE_UNSPECIFIED", "CREATING", "CREATED", "UPDATING", "DELETING", "DOWN"])
      .optional(),
    uid: z.string().optional(),
  })
  .strict();

const appConnectionBodySchema = z
  .object({
    applicationEndpoint: z
      .object({
        host: z.string().min(1),
        port: z.number().int().min(0).max(65535),
      })
      .strict()
      .optional(),
    connectors: z.array(z.string()).optional(),
    createTime: z.string().optional(),
    displayName: z.string().max(64).optional(),
    gateway: z
      .object({
        appGateway: z.string().optional(),
        ingressPort: z.number().int().optional(),
        l7psc: z.string().optional(),
        type: z.enum(["TYPE_UNSPECIFIED", "GCP_REGIONAL_MIG"]).optional(),
        uri: z.string().optional(),
      })
      .strict()
      .optional(),
    labels: labelsSchema.optional(),
    name: z.string().optional(),
    state: z
      .enum(["STATE_UNSPECIFIED", "CREATING", "CREATED", "UPDATING", "DELETING", "DOWN"])
      .optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "TCP_PROXY"]).optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const appGatewayBodySchema = z
  .object({
    allocatedConnections: z
      .array(z.object({ ingressPort: z.number().int().optional(), pscUri: z.string().optional() }).strict())
      .optional(),
    createTime: z.string().optional(),
    displayName: z.string().max(64).optional(),
    hostType: z.enum(["HOST_TYPE_UNSPECIFIED", "GCP_REGIONAL_MIG"]).optional(),
    labels: labelsSchema.optional(),
    name: z.string().optional(),
    state: z
      .enum(["STATE_UNSPECIFIED", "CREATING", "CREATED", "UPDATING", "DELETING", "DOWN"])
      .optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "TCP_PROXY"]).optional(),
    uid: z.string().optional(),
    updateTime: z.string().optional(),
    uri: z.string().optional(),
  })
  .strict();

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional(),
            members: z.array(z.string()).optional(),
            condition: exprSchema.optional(),
          })
          .strict()
      )
      .optional(),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string().optional(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
                    exemptedMembers: z.array(z.string()).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
      )
      .optional(),
    etag: z.string().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server: one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "report_app_connector_status",
    description: "Reports the health status of a BeyondCorp AppConnector to the service.",
    method: "POST",
    path: "/v1/{appConnector}:reportStatus",
    inputSchema: z
      .object({
        ...commonQuery,
        appConnector: resourceName,
        body: z
          .object({
            requestId: z.string().optional(),
            resourceInfo: resourceInfoSchema.optional(),
            validateOnly: z.boolean().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    handler: (input, client) => client.reportAppConnectorStatus(input.appConnector, input.body),
  }),
  defineTool({
    name: "resolve_instance_config",
    description:
      "Gets the instance configuration of an AppConnector, including images and Pub/Sub notification settings.",
    method: "GET",
    path: "/v1/{appConnector}:resolveInstanceConfig",
    inputSchema: z.object({ ...commonQuery, appConnector: resourceName }).strict(),
    handler: (input, client) => client.resolveInstanceConfig(input.appConnector),
  }),
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation, indicating the client no longer cares about its result.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        ...commonQuery,
        name: resourceName,
        requestId: z.string().optional().describe("Idempotency token for the request."),
        validateOnly: z.boolean().optional().describe("Validates the request by executing a dry-run."),
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "name");
      return client.deleteOperation(value, query);
    },
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so its result can be polled.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ ...commonQuery, name: resourceName }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "patch_app_connector",
    description: "Updates the parameters of a single AppConnector, for example its labels or display name.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        ...commonQuery,
        name: resourceName,
        requestId: z.string().optional().describe("Idempotency token for the request."),
        updateMask: z.string().optional().describe("Mask of fields to update, for example labels,display_name."),
        validateOnly: z.boolean().optional().describe("Validates the request by executing a dry-run."),
        body: appConnectorBodySchema,
      })
      .strict(),
    handler: (input, client) => {
      const rest: Record<string, unknown> = { ...input };
      delete rest.name;
      const body = rest.body;
      delete rest.body;
      return client.patchAppConnector(input.name, appConnectorBodySchema.parse(body), toQuery(rest));
    },
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the Google Cloud locations supported by the BeyondCorp service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        ...commonQuery,
        name: resourceName,
        filter: filterQuery,
        pageSize: pageSizeQuery,
        pageToken: pageTokenQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "name");
      return client.listLocations(value, query);
    },
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match the specified filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({
        ...commonQuery,
        name: resourceName,
        filter: filterQuery,
        pageSize: pageSizeQuery,
        pageToken: pageTokenQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "name");
      return client.listOperations(value, query);
    },
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ ...commonQuery, name: resourceName, body: z.object({}).strict().optional() }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body),
  }),
  defineTool({
    name: "list_app_connections",
    description: "Lists BeyondCorp AppConnections in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/appConnections",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        filter: filterQuery,
        orderBy: orderByQuery,
        pageSize: pageSizeQuery,
        pageToken: pageTokenQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "parent");
      return client.listAppConnections(value, query);
    },
  }),
  defineTool({
    name: "create_app_connection",
    description: "Creates a new BeyondCorp AppConnection in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/appConnections",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        appConnectionId: z.string().optional().describe("User-settable AppConnection resource id."),
        requestId: z.string().optional().describe("Idempotency token for the request."),
        validateOnly: z.boolean().optional().describe("Validates the request by executing a dry-run."),
        body: appConnectionBodySchema,
      })
      .strict(),
    handler: (input, client) => {
      const rest: Record<string, unknown> = { ...input };
      delete rest.parent;
      const body = rest.body;
      delete rest.body;
      return client.createAppConnection(input.parent, appConnectionBodySchema.parse(body), toQuery(rest));
    },
  }),
  defineTool({
    name: "resolve_app_connections",
    description: "Resolves AppConnection details for a given AppConnector so it knows what to connect to.",
    method: "GET",
    path: "/v1/{parent}/appConnections:resolve",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        appConnectorId: z.string().optional().describe("Connector associated with the AppConnections."),
        pageSize: pageSizeQuery,
        pageToken: pageTokenQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "parent");
      return client.resolveAppConnections(value, query);
    },
  }),
  defineTool({
    name: "list_app_connectors",
    description: "Lists BeyondCorp AppConnectors in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/appConnectors",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        filter: filterQuery,
        orderBy: orderByQuery,
        pageSize: pageSizeQuery,
        pageToken: pageTokenQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "parent");
      return client.listAppConnectors(value, query);
    },
  }),
  defineTool({
    name: "create_app_connector",
    description: "Creates a new BeyondCorp AppConnector in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/appConnectors",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        appConnectorId: z.string().optional().describe("User-settable AppConnector resource id."),
        requestId: z.string().optional().describe("Idempotency token for the request."),
        validateOnly: z.boolean().optional().describe("Validates the request by executing a dry-run."),
        body: appConnectorBodySchema,
      })
      .strict(),
    handler: (input, client) => {
      const rest: Record<string, unknown> = { ...input };
      delete rest.parent;
      const body = rest.body;
      delete rest.body;
      return client.createAppConnector(input.parent, appConnectorBodySchema.parse(body), toQuery(rest));
    },
  }),
  defineTool({
    name: "list_app_gateways",
    description: "Lists BeyondCorp AppGateways in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/appGateways",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        filter: filterQuery,
        orderBy: orderByQuery,
        pageSize: pageSizeQuery,
        pageToken: pageTokenQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "parent");
      return client.listAppGateways(value, query);
    },
  }),
  defineTool({
    name: "create_app_gateway",
    description: "Creates a new BeyondCorp AppGateway in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/appGateways",
    inputSchema: z
      .object({
        ...commonQuery,
        parent: parentName,
        appGatewayId: z.string().optional().describe("User-settable AppGateway resource id."),
        requestId: z.string().optional().describe("Idempotency token for the request."),
        validateOnly: z.boolean().optional().describe("Validates the request by executing a dry-run."),
        body: appGatewayBodySchema,
      })
      .strict(),
    handler: (input, client) => {
      const rest: Record<string, unknown> = { ...input };
      delete rest.parent;
      const body = rest.body;
      delete rest.body;
      return client.createAppGateway(input.parent, appGatewayBodySchema.parse(body), toQuery(rest));
    },
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the access control policy for a resource, returning an empty policy when none is set.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        ...commonQuery,
        resource: resourceName,
        "options.requestedPolicyVersion": z
          .number()
          .int()
          .optional()
          .describe("Maximum policy version used to format the policy: 0, 1 or 3."),
      })
      .strict(),
    handler: (input, client) => {
      const { value, query } = split(input, "resource");
      return client.getIamPolicy(value, query);
    },
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the access control policy on a resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        ...commonQuery,
        resource: resourceName,
        body: z
          .object({
            policy: policySchema.optional(),
            updateMask: z.string().optional().describe("Field mask of the policy fields to modify."),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the subset of requested permissions that the caller holds on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        ...commonQuery,
        resource: resourceName,
        body: z
          .object({
            permissions: z.array(z.string()).optional().describe("Permissions to check, without wildcards."),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: BeyondCorpClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
