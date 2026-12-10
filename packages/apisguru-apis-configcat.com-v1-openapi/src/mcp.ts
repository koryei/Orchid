/**
 * Semantic MCP (Model Context Protocol) server surface for the ConfigCat
 * Public Management API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ConfigCatClient}.
 */
import { z } from "zod";
import { ConfigCatClient, ENDPOINT_PARAMS, SDK_ENDPOINTS } from "./client";
import type { EndpointParam } from "./client";

/** A single MCP tool exposing one management-API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ConfigCatClient) => Promise<unknown>;
}

/** Describes what kind of request body an operation accepts. */
export type BodyKind = "none" | "json" | "jsonArray" | "optionalJson";

/** Per-operation MCP metadata. */
export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly body: BodyKind;
}

const jsonBody = z.record(z.string(), z.unknown());
const jsonArrayBody = z.array(z.unknown());
const optionalJsonBody = z.record(z.string(), z.unknown()).optional();

const INTEGER_PARAMS = new Set(["settingId", "permissionGroupId", "tagId"]);

function paramSchema(param: EndpointParam): z.ZodTypeAny {
  let schema: z.ZodTypeAny;
  if (INTEGER_PARAMS.has(param.name)) {
    schema = z.number().int();
  } else {
    schema = z.string().min(1);
  }
  return param.required ? schema : schema.optional();
}

function bodySchema(kind: BodyKind): z.ZodTypeAny | undefined {
  switch (kind) {
    case "json":
      return jsonBody;
    case "jsonArray":
      return jsonArrayBody;
    case "optionalJson":
      return optionalJsonBody;
    case "none":
      return undefined;
  }
}

function buildSchema(method: string, path: string, body: BodyKind): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of ENDPOINT_PARAMS[`${method} ${path}`] ?? []) {
    shape[param.name] = paramSchema(param);
  }
  const bodyPart = bodySchema(body);
  if (bodyPart) {
    shape["body"] = bodyPart;
  }
  return z.object(shape).strict();
}

function slugToSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function collect(
  input: Record<string, unknown>,
  params: readonly EndpointParam[],
  location: EndpointParam["in"]
): Record<string, string | number | boolean> | undefined {
  const out: Record<string, string | number | boolean> = {};
  for (const param of params) {
    if (param.in !== location) continue;
    const value = input[param.name];
    if (value === undefined) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[param.name] = value;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function makeTool(method: string, path: string, spec: ToolSpec): McpTool {
  const params = ENDPOINT_PARAMS[`${method} ${path}`] ?? [];
  const inputSchema = buildSchema(method, path, spec.body);
  return {
    name: spec.name,
    description: spec.description,
    method,
    path,
    inputSchema,
    handler: async (args: unknown, client: ConfigCatClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args);
      const input = parsed as Record<string, unknown>;
      return client.request<unknown>(method, path, {
        pathParams: collect(input, params, "path"),
        query: collect(input, params, "query"),
        headers: (() => {
          const headers = collect(input, params, "header");
          if (!headers) return undefined;
          const asStrings: Record<string, string> = {};
          for (const [key, value] of Object.entries(headers)) asStrings[key] = String(value);
          return asStrings;
        })(),
        body: input["body"],
      });
    },
  };
}

/** MCP metadata for every operation, keyed by `"METHOD path"`. */
const TOOL_SPECS: Readonly<Record<string, ToolSpec>> = {
  "POST /v1/code-references": {
    name: "upload_code_references",
    description: "Uploads Feature Flag and Setting usage references for a Config.",
    body: "json",
  },
  "POST /v1/code-references/delete-reports": {
    name: "delete_code_reference_reports",
    description: "Deletes previously uploaded code reference reports for a repository.",
    body: "json",
  },
  "DELETE /v1/configs/{configId}": {
    name: "delete_config",
    description: "Removes a Config identified by its id.",
    body: "none",
  },
  "GET /v1/configs/{configId}": {
    name: "get_config",
    description: "Returns the metadata of a Config identified by its id.",
    body: "none",
  },
  "PUT /v1/configs/{configId}": {
    name: "update_config",
    description: "Updates a Config identified by its id.",
    body: "json",
  },
  "GET /v1/configs/{configId}/deleted-settings": {
    name: "get_deleted_settings",
    description: "Lists the Feature Flags and Settings that were deleted from a Config.",
    body: "none",
  },
  "GET /v1/configs/{configId}/environments/{environmentId}": {
    name: "get_sdk_keys",
    description: "Returns the SDK Keys of a Config in a specified Environment.",
    body: "none",
  },
  "GET /v1/configs/{configId}/environments/{environmentId}/values": {
    name: "get_setting_values",
    description: "Returns the served values of every Setting of a Config in an Environment.",
    body: "none",
  },
  "POST /v1/configs/{configId}/environments/{environmentId}/values": {
    name: "post_setting_values",
    description: "Replaces the served values of Settings in a Config and Environment.",
    body: "json",
  },
  "GET /v1/configs/{configId}/settings": {
    name: "get_settings",
    description: "Lists the Feature Flags and Settings defined in a Config.",
    body: "none",
  },
  "POST /v1/configs/{configId}/settings": {
    name: "create_setting",
    description: "Creates a Feature Flag or Setting in a Config.",
    body: "json",
  },
  "DELETE /v1/environments/{environmentId}": {
    name: "delete_environment",
    description: "Removes an Environment identified by its id.",
    body: "none",
  },
  "GET /v1/environments/{environmentId}": {
    name: "get_environment",
    description: "Returns the metadata of an Environment identified by its id.",
    body: "none",
  },
  "PUT /v1/environments/{environmentId}": {
    name: "update_environment",
    description: "Updates an Environment identified by its id.",
    body: "json",
  },
  "DELETE /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}": {
    name: "delete_integration_link",
    description: "Deletes an integration link attached to a Setting in an Environment.",
    body: "none",
  },
  "POST /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}": {
    name: "add_or_update_integration_link",
    description: "Adds or updates an integration link attached to a Setting in an Environment.",
    body: "optionalJson",
  },
  "GET /v1/environments/{environmentId}/settings/{settingId}/value": {
    name: "get_setting_value",
    description: "Returns the served value, targeting rules and percentage rules of a Setting.",
    body: "none",
  },
  "PATCH /v1/environments/{environmentId}/settings/{settingId}/value": {
    name: "update_setting_value",
    description: "Applies JSON Patch operations to the served value of a Setting.",
    body: "jsonArray",
  },
  "PUT /v1/environments/{environmentId}/settings/{settingId}/value": {
    name: "replace_setting_value",
    description: "Replaces the whole served value of a Setting.",
    body: "json",
  },
  "GET /v1/integrationLink/{integrationLinkType}/{key}/details": {
    name: "get_integration_link_details",
    description: "Returns the details of an integration link by type and key.",
    body: "none",
  },
  "POST /v1/jira/Connect": {
    name: "connect_jira",
    description: "Connects a Jira instance to ConfigCat.",
    body: "optionalJson",
  },
  "POST /v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}": {
    name: "jira_add_or_update_integration_link",
    description: "Adds or updates a Jira integration link for a Setting in an Environment.",
    body: "optionalJson",
  },
  "GET /v1/me": {
    name: "get_me",
    description: "Returns the authenticated user's details.",
    body: "none",
  },
  "GET /v1/organizations": {
    name: "get_organizations",
    description: "Lists the Organizations that belong to the user.",
    body: "none",
  },
  "GET /v1/organizations/{organizationId}/auditlogs": {
    name: "get_organization_auditlogs",
    description: "Lists Audit log items for an Organization, optionally filtered.",
    body: "none",
  },
  "GET /v1/organizations/{organizationId}/members": {
    name: "get_organization_members",
    description: "Lists the Members of an Organization.",
    body: "none",
  },
  "DELETE /v1/organizations/{organizationId}/members/{userId}": {
    name: "delete_organization_member",
    description: "Removes a Member from an Organization.",
    body: "none",
  },
  "POST /v1/organizations/{organizationId}/members/{userId}": {
    name: "add_member_to_group",
    description: "Adds a Member to Permission Groups or moves them between them.",
    body: "json",
  },
  "POST /v1/organizations/{organizationId}/products": {
    name: "create_product",
    description: "Creates a Product in an Organization.",
    body: "json",
  },
  "DELETE /v1/permissions/{permissionGroupId}": {
    name: "delete_permission_group",
    description: "Removes a Permission Group identified by its id.",
    body: "none",
  },
  "GET /v1/permissions/{permissionGroupId}": {
    name: "get_permission_group",
    description: "Returns the metadata of a Permission Group identified by its id.",
    body: "none",
  },
  "PUT /v1/permissions/{permissionGroupId}": {
    name: "update_permission_group",
    description: "Updates a Permission Group identified by its id.",
    body: "json",
  },
  "GET /v1/products": {
    name: "get_products",
    description: "Lists the Products that belong to the user.",
    body: "none",
  },
  "DELETE /v1/products/{productId}": {
    name: "delete_product",
    description: "Removes a Product identified by its id.",
    body: "none",
  },
  "GET /v1/products/{productId}": {
    name: "get_product",
    description: "Returns the metadata of a Product identified by its id.",
    body: "none",
  },
  "PUT /v1/products/{productId}": {
    name: "update_product",
    description: "Updates a Product identified by its id.",
    body: "json",
  },
  "GET /v1/products/{productId}/auditlogs": {
    name: "get_auditlogs",
    description: "Lists Audit log items for a Product, optionally filtered by Config or Environment.",
    body: "none",
  },
  "GET /v1/products/{productId}/configs": {
    name: "get_configs",
    description: "Lists the Configs that belong to a Product.",
    body: "none",
  },
  "POST /v1/products/{productId}/configs": {
    name: "create_config",
    description: "Creates a Config in a Product.",
    body: "json",
  },
  "GET /v1/products/{productId}/environments": {
    name: "get_environments",
    description: "Lists the Environments that belong to a Product.",
    body: "none",
  },
  "POST /v1/products/{productId}/environments": {
    name: "create_environment",
    description: "Creates an Environment in a Product.",
    body: "json",
  },
  "GET /v1/products/{productId}/members": {
    name: "get_product_members",
    description: "Lists the Members of a Product.",
    body: "none",
  },
  "POST /v1/products/{productId}/members/invite": {
    name: "invite_member",
    description: "Invites a Member into a Product.",
    body: "json",
  },
  "DELETE /v1/products/{productId}/members/{userId}": {
    name: "delete_product_member",
    description: "Removes a Member from a Product.",
    body: "none",
  },
  "GET /v1/products/{productId}/permissions": {
    name: "get_permission_groups",
    description: "Lists the Permission Groups that belong to a Product.",
    body: "none",
  },
  "POST /v1/products/{productId}/permissions": {
    name: "create_permission_group",
    description: "Creates a Permission Group in a Product.",
    body: "json",
  },
  "GET /v1/products/{productId}/segments": {
    name: "get_segments",
    description: "Lists the Segments that belong to a Product.",
    body: "none",
  },
  "POST /v1/products/{productId}/segments": {
    name: "create_segment",
    description: "Creates a Segment in a Product.",
    body: "json",
  },
  "GET /v1/products/{productId}/tags": {
    name: "get_tags",
    description: "Lists the Tags of a Product.",
    body: "none",
  },
  "POST /v1/products/{productId}/tags": {
    name: "create_tag",
    description: "Creates a Tag in a Product.",
    body: "json",
  },
  "DELETE /v1/segments/{segmentId}": {
    name: "delete_segment",
    description: "Removes a Segment identified by its id.",
    body: "none",
  },
  "GET /v1/segments/{segmentId}": {
    name: "get_segment",
    description: "Returns the metadata of a Segment identified by its id.",
    body: "none",
  },
  "PUT /v1/segments/{segmentId}": {
    name: "update_segment",
    description: "Updates a Segment identified by its id.",
    body: "json",
  },
  "DELETE /v1/settings/{settingId}": {
    name: "delete_setting",
    description: "Removes a Feature Flag or Setting identified by its id.",
    body: "none",
  },
  "GET /v1/settings/{settingId}": {
    name: "get_setting",
    description: "Returns the metadata of a Feature Flag or Setting identified by its id.",
    body: "none",
  },
  "PATCH /v1/settings/{settingId}": {
    name: "update_setting",
    description: "Applies JSON Patch operations to the metadata of a Feature Flag or Setting.",
    body: "jsonArray",
  },
  "GET /v1/settings/{settingKeyOrId}/value": {
    name: "get_setting_value_by_sdkkey",
    description: "Returns a Setting's value using the X-CONFIGCAT-SDKKEY header.",
    body: "none",
  },
  "PATCH /v1/settings/{settingKeyOrId}/value": {
    name: "update_setting_value_by_sdkkey",
    description: "Applies JSON Patch operations to a Setting's value using the SDK key header.",
    body: "jsonArray",
  },
  "PUT /v1/settings/{settingKeyOrId}/value": {
    name: "replace_setting_value_by_sdkkey",
    description: "Replaces a Setting's value using the SDK key header.",
    body: "json",
  },
  "DELETE /v1/tags/{tagId}": {
    name: "delete_tag",
    description: "Deletes a Tag identified by its id.",
    body: "none",
  },
  "GET /v1/tags/{tagId}": {
    name: "get_tag",
    description: "Returns the metadata of a Tag identified by its id.",
    body: "none",
  },
  "PUT /v1/tags/{tagId}": {
    name: "update_tag",
    description: "Updates a Tag identified by its id.",
    body: "json",
  },
  "GET /v1/tags/{tagId}/settings": {
    name: "get_settings_by_tag",
    description: "Lists the Settings that carry a given Tag.",
    body: "none",
  },
};

function fallbackSpec(method: string, path: string): ToolSpec {
  return {
    name: slugToSnake(`${method}_${path}`),
    description: `${method} ${path}`,
    body: "optionalJson",
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const key = `${endpoint.method} ${endpoint.path}`;
  const spec = TOOL_SPECS[key] ?? fallbackSpec(endpoint.method, endpoint.path);
  return makeTool(endpoint.method, endpoint.path, spec);
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ConfigCatClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
