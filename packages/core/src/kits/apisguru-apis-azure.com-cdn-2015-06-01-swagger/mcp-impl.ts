/**
 * The MCP tool catalogue of the Azure CDN API: one row per OpenAPI operation.
 * Path fields are derived from the route template, so a tool can never drift
 * from the SDK endpoint it wraps.
 */
import { z } from "zod";
import { ROUTES } from "./endpoints";
import type { OrchidClientBase } from "./client-impl";
import { defineTool, jsonBody, type McpTool } from "./mcp-kit";
import {
  apiVersionSchema,
  checkNameAvailabilityBodySchema,
  contentPathsSchema,
  customDomainBodySchema,
  customDomainNameSchema,
  endpointCreateBodySchema,
  endpointNameSchema,
  endpointUpdateBodySchema,
  originBodySchema,
  originNameSchema,
  profileCreateBodySchema,
  profileNameSchema,
  profileUpdateBodySchema,
  resourceGroupNameSchema,
  subscriptionIdSchema,
  validateCustomDomainBodySchema,
} from "./mcp-schemas";

const PATH_SCHEMAS: Readonly<Record<string, z.ZodType<string>>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  profileName: profileNameSchema,
  endpointName: endpointNameSchema,
  customDomainName: customDomainNameSchema,
  originName: originNameSchema,
};

const BODY_SCHEMAS: Readonly<Record<string, z.ZodType>> = {
  nameAvailability: checkNameAvailabilityBodySchema,
  profileCreate: profileCreateBodySchema,
  profileUpdate: profileUpdateBodySchema,
  endpointCreate: endpointCreateBodySchema,
  endpointUpdate: endpointUpdateBodySchema,
  customDomain: customDomainBodySchema,
  origin: originBodySchema,
  contentPaths: contentPathsSchema,
  validateCustomDomain: validateCustomDomainBodySchema,
};

const ROUTE_BY_METHOD: ReadonlyMap<string, readonly [string, string]> = new Map(
  ROUTES.map(([method, path, name]) => [name, [method, path] as const])
);

/** `profiles_get` -> `profilesGet`, the SDK method that serves the tool. */
function camelCase(toolName: string): string {
  return toolName.replace(/_([a-z])/g, (_match: string, next: string) => next.toUpperCase());
}

/** Path parameters of a route template, each bound to its validated schema. */
function pathFields(path: string): Record<string, z.ZodType<string>> {
  const fields: Record<string, z.ZodType<string>> = {};
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1] ?? "";
    const schema = PATH_SCHEMAS[name];
    if (schema === undefined) {
      throw new Error(`Unknown path parameter: ${name}`);
    }
    fields[name] = schema;
  }
  return fields;
}

function dispatch(
  client: OrchidClientBase,
  methodName: string,
  params: Record<string, unknown>
): Promise<unknown> {
  const operations = client as unknown as Record<
    string,
    ((input: Record<string, unknown>) => Promise<unknown>) | undefined
  >;
  const operation = operations[methodName];
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${methodName}`);
  }
  return operation.call(client, params);
}

/** `[tool name, description, body schema key]` for every OpenAPI operation. */
const CATALOGUE: readonly (readonly [string, string, string?])[] = [
  ["name_availability_check_name_availability", "Checks the availability of a CDN endpoint name without creating it.", "nameAvailability"],
  ["operations_list", "Lists all available CDN REST API operations."],
  ["profiles_list_by_subscription_id", "Lists the CDN profiles within an Azure subscription."],
  ["profiles_list_by_resource_group", "Lists the CDN profiles within a resource group."],
  ["profiles_delete_if_exists", "Deletes an existing CDN profile and all of its subresources."],
  ["profiles_get", "Gets a CDN profile with the specified parameters."],
  ["profiles_update", "Updates an existing CDN profile.", "profileUpdate"],
  ["profiles_create", "Creates a new CDN profile.", "profileCreate"],
  ["endpoints_list_by_profile", "Lists existing CDN endpoints within a profile."],
  ["endpoints_delete_if_exists", "Deletes an existing CDN endpoint."],
  ["endpoints_get", "Gets an existing CDN endpoint."],
  ["endpoints_update", "Updates an existing CDN endpoint (tags and origin host header).", "endpointUpdate"],
  ["endpoints_create", "Creates a new CDN endpoint.", "endpointCreate"],
  ["custom_domains_list_by_endpoint", "Lists the existing CDN custom domains within an endpoint."],
  ["custom_domains_delete_if_exists", "Deletes an existing CDN custom domain within an endpoint."],
  ["custom_domains_get", "Gets an existing CDN custom domain within an endpoint."],
  ["custom_domains_update", "Updates an existing CDN custom domain within an endpoint.", "customDomain"],
  ["custom_domains_create", "Creates a new CDN custom domain within an endpoint.", "customDomain"],
  ["endpoints_load_content", "Forcibly pre-loads CDN endpoint content.", "contentPaths"],
  ["origins_list_by_endpoint", "Lists the existing CDN origins within an endpoint."],
  ["origins_delete_if_exists", "Deletes an existing CDN origin within an endpoint."],
  ["origins_get", "Gets an existing CDN origin within an endpoint."],
  ["origins_update", "Updates an existing CDN origin within an endpoint.", "origin"],
  ["origins_create", "Creates a new CDN origin within an endpoint.", "origin"],
  ["endpoints_purge_content", "Forcibly purges CDN endpoint content.", "contentPaths"],
  ["endpoints_start", "Starts an existing stopped CDN endpoint."],
  ["endpoints_stop", "Stops an existing running CDN endpoint."],
  ["endpoints_validate_custom_domain", "Validates a custom domain mapping against DNS.", "validateCustomDomain"],
  ["profiles_generate_sso_uri", "Generates a dynamic SSO URI for the CDN Supplemental Portal."],
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClientBase): readonly McpTool[] {
  return CATALOGUE.map(([name, description, bodyKey]) => {
    const methodName = camelCase(name);
    const route = ROUTE_BY_METHOD.get(methodName);
    if (route === undefined) {
      throw new Error(`Unknown tool route: ${name}`);
    }
    const [method, path] = route;
    const bodySchema = bodyKey === undefined ? undefined : BODY_SCHEMAS[bodyKey];
    const shape: Record<string, z.ZodType> = { ...pathFields(path), apiVersion: apiVersionSchema };
    if (bodySchema !== undefined) {
      shape.body = bodySchema;
    }
    return defineTool({
      name,
      description: `${description} Via ${method} ${path}.`,
      method,
      path,
      operationId: methodName,
      inputSchema: z.object(shape).strict(),
      execute: async (input): Promise<unknown> => {
        const params = { ...(input as Record<string, unknown>) };
        if (params.body !== undefined) {
          params.body = jsonBody(params.body);
        }
        return dispatch(client, methodName, params);
      },
    });
  });
}
