/**
 * Semantic MCP server tools for the Azure Network Route Filters API
 * (Microsoft.Network 2019-04-01). Every OpenAPI operation is exposed as a
 * tool with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { RouteFiltersClient } from "./client";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const routeFilterNameSchema = z.string().min(1).describe("The name of the route filter.");
const ruleNameSchema = z.string().min(1).describe("The name of the route filter rule.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const routeFilterRulePropertiesSchema = z
  .object({
    access: z.enum(["Allow", "Deny"]).optional().describe("Access to be allowed or denied."),
    communities: z.array(z.string()).optional().describe("BGP community values to filter on."),
    provisioningState: z.string().optional().describe("Provisioning state of the resource."),
    routeFilterRuleType: z.enum(["Community"]).optional().describe("The rule type of the rule."),
  })
  .strict();

const routeFilterRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    location: z.string().optional().describe("Resource location."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .strict();

const routeFilterPropertiesSchema = z
  .object({
    rules: z.array(routeFilterRuleSchema).optional().describe("Rules contained within the filter."),
    peerings: z.array(subResourceSchema).optional().describe("Express route circuit peerings."),
    ipv6Peerings: z.array(subResourceSchema).optional().describe("IPv6 peerings."),
    provisioningState: z.string().optional().describe("Provisioning state of the resource."),
  })
  .strict();

const routeFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: routeFilterPropertiesSchema.optional(),
  })
  .strict();

const patchRouteFilterRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: routeFilterRulePropertiesSchema.optional(),
  })
  .strict();

const signalSchema = z
  .custom<AbortSignal>((value) => value instanceof AbortSignal, {
    message: "Expected an AbortSignal",
  })
  .optional();

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<unknown>;
}

/**
 * Builds the MCP tool set bound to a concrete SDK client instance. Tests and
 * hosts inject a client configured with their own fetch implementation.
 */
export function createTools(client: RouteFiltersClient): McpTool[] {
  const listRouteFiltersSchema = z
    .object({ subscriptionId: subscriptionIdSchema, signal: signalSchema })
    .strict();
  const listByResourceGroupSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      signal: signalSchema,
    })
    .strict();
  const getRouteFilterSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      expand: z.string().optional().describe("Expands referenced express route bgp peering resources."),
      signal: signalSchema,
    })
    .strict();
  const createOrUpdateRouteFilterSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      body: routeFilterSchema,
      signal: signalSchema,
    })
    .strict();
  const updateRouteFilterSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      body: patchRouteFilterSchema,
      signal: signalSchema,
    })
    .strict();
  const deleteRouteFilterSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      signal: signalSchema,
    })
    .strict();
  const listRulesSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      signal: signalSchema,
    })
    .strict();
  const getRuleSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      ruleName: ruleNameSchema,
      signal: signalSchema,
    })
    .strict();
  const createOrUpdateRuleSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      ruleName: ruleNameSchema,
      body: routeFilterRuleSchema,
      signal: signalSchema,
    })
    .strict();
  const updateRuleSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      ruleName: ruleNameSchema,
      body: patchRouteFilterRuleSchema,
      signal: signalSchema,
    })
    .strict();
  const deleteRuleSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      routeFilterName: routeFilterNameSchema,
      ruleName: ruleNameSchema,
      signal: signalSchema,
    })
    .strict();

  return [
    {
      name: "route_filters_list",
      description: "Gets all route filters in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      inputSchema: listRouteFiltersSchema,
      handler: async (input) => {
        const args = listRouteFiltersSchema.parse(input);
        return client.listRouteFilters(args.subscriptionId, { signal: args.signal });
      },
    },
    {
      name: "route_filters_list_by_resource_group",
      description: "Gets all route filters in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      inputSchema: listByResourceGroupSchema,
      handler: async (input) => {
        const args = listByResourceGroupSchema.parse(input);
        return client.listRouteFiltersByResourceGroup(args.subscriptionId, args.resourceGroupName, {
          signal: args.signal,
        });
      },
    },
    {
      name: "route_filters_get",
      description: "Gets the specified route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      inputSchema: getRouteFilterSchema,
      handler: async (input) => {
        const args = getRouteFilterSchema.parse(input);
        return client.getRouteFilter(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.expand,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filters_create_or_update",
      description: "Creates or updates a route filter in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      inputSchema: createOrUpdateRouteFilterSchema,
      handler: async (input) => {
        const args = createOrUpdateRouteFilterSchema.parse(input);
        return client.createOrUpdateRouteFilter(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.body,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filters_update",
      description: "Updates a route filter in a specified resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      inputSchema: updateRouteFilterSchema,
      handler: async (input) => {
        const args = updateRouteFilterSchema.parse(input);
        return client.updateRouteFilter(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.body,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filters_delete",
      description: "Deletes the specified route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      inputSchema: deleteRouteFilterSchema,
      handler: async (input) => {
        const args = deleteRouteFilterSchema.parse(input);
        return client.deleteRouteFilter(args.subscriptionId, args.resourceGroupName, args.routeFilterName, {
          signal: args.signal,
        });
      },
    },
    {
      name: "route_filter_rules_list",
      description: "Gets all RouteFilterRules in a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      inputSchema: listRulesSchema,
      handler: async (input) => {
        const args = listRulesSchema.parse(input);
        return client.listRouteFilterRules(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filter_rules_get",
      description: "Gets the specified rule from a route filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      inputSchema: getRuleSchema,
      handler: async (input) => {
        const args = getRuleSchema.parse(input);
        return client.getRouteFilterRule(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.ruleName,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filter_rules_create_or_update",
      description: "Creates or updates a route in the specified route filter.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      inputSchema: createOrUpdateRuleSchema,
      handler: async (input) => {
        const args = createOrUpdateRuleSchema.parse(input);
        return client.createOrUpdateRouteFilterRule(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.ruleName,
          args.body,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filter_rules_update",
      description: "Updates a route in the specified route filter.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      inputSchema: updateRuleSchema,
      handler: async (input) => {
        const args = updateRuleSchema.parse(input);
        return client.updateRouteFilterRule(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.ruleName,
          args.body,
          { signal: args.signal }
        );
      },
    },
    {
      name: "route_filter_rules_delete",
      description: "Deletes the specified rule from a route filter.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      inputSchema: deleteRuleSchema,
      handler: async (input) => {
        const args = deleteRuleSchema.parse(input);
        return client.deleteRouteFilterRule(
          args.subscriptionId,
          args.resourceGroupName,
          args.routeFilterName,
          args.ruleName,
          { signal: args.signal }
        );
      },
    },
  ];
}

/** Default MCP tool set bound to a client using the ambient fetch. */
export const MCP_TOOLS: McpTool[] = createTools(new RouteFiltersClient());
