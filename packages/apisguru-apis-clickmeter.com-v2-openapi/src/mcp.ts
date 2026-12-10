import { z } from "zod";
import { ClickMeterClient, type ClientOptions } from "./client.js";

/**
 * Semantic MCP server for the ClickMeter API v2.
 * Every (METHOD, path) of the OpenAPI document is exposed as one tool with a
 * strict Zod input schema and an executable handler wired to the SDK client.
 */

export interface McpToolInput {
  params?: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: McpToolInput) => Promise<unknown>;
}

/**
 * [operationId, summary, method, path, path params (space separated),
 *  query params (space separated, "!" marks required), has body]
 */
type ToolRow = readonly [
  op: string,
  summary: string,
  method: string,
  path: string,
  pathParams: string,
  query: string,
  body: boolean,
];

const TOOL_ROWS: readonly ToolRow[] = [
  ["Account_Get", "Retrieve current account data", "GET", "/account", "", "", false],
  ["Account_Post", "Update current account data", "POST", "/account", "", "", true],
  ["Account_GetDomainWhitelist", "Retrieve list of a domains allowed to redirect in DDU mode", "GET", "/account/domainwhitelist", "", "offset limit", false],
  ["Account_PutDomainWhitelist", "Create an domain entry", "POST", "/account/domainwhitelist", "", "", true],
  ["Account_DeleteDomainWhitelist", "Delete an domain entry", "DELETE", "/account/domainwhitelist/{whitelistId}", "whitelistId", "", false],
  ["Account_GetGuests", "Retrieve list of a guest", "GET", "/account/guests", "", "offset limit sortBy sortDirection textSearch", false],
  ["Account_PutGuest", "Create a guest", "POST", "/account/guests", "", "", true],
  ["Account_GetGuestsCount", "Retrieve count of guests", "GET", "/account/guests/count", "", "textSearch", false],
  ["Account_DeleteGuest", "Delete a guest", "DELETE", "/account/guests/{guestId}", "guestId", "", false],
  ["Account_GetGuest", "Retrieve a guest", "GET", "/account/guests/{guestId}", "guestId", "", false],
  ["Account_PostGuest", "Update a guest", "POST", "/account/guests/{guestId}", "guestId", "", true],
  ["Account_GetPermissions", "Retrieve permissions for a guest", "GET", "/account/guests/{guestId}/permissions", "guestId", "entityType offset limit type entityId", false],
  ["Account_GetPermissionsCount", "Retrieve count of the permissions for a guest", "GET", "/account/guests/{guestId}/permissions/count", "guestId", "entityType type entityId", false],
  ["post_account_guests_guestId_type_permissions_patch", "Change the permission on a shared object", "POST", "/account/guests/{guestId}/{type}/permissions/patch", "guestId type", "", true],
  ["Account_PatchPermissions", "Change the permission on a shared object", "PUT", "/account/guests/{guestId}/{type}/permissions/patch", "guestId type", "", true],
  ["Account_GetIpBlacklist", "Retrieve list of a ip to exclude from event tracking", "GET", "/account/ipblacklist", "", "offset limit", false],
  ["Account_PutIpBlacklist", "Create an ip blacklist entry", "POST", "/account/ipblacklist", "", "", true],
  ["Account_DeleteIpBlacklist", "Delete an ip blacklist entry", "DELETE", "/account/ipblacklist/{blacklistId}", "blacklistId", "", false],
  ["Account_GetPlan", "Retrieve current account plan", "GET", "/account/plan", "", "", false],
  ["Aggregated_GetStatisticsSingle", "Retrieve statistics about this customer for a timeframe", "GET", "/aggregated", "", "timeFrame! fromDay toDay hourly onlyFavorites", false],
  ["Aggregated_GetStatisticsList", "Retrieve statistics grouped by a temporal entity", "GET", "/aggregated/list", "", "timeFrame! fromDay toDay groupBy", false],
  ["Aggregated_GetConversionsSummary", "Retrieve statistics about a subset of conversions for a timeframe", "GET", "/aggregated/summary/conversions", "", "timeFrame! fromDay toDay status sortBy sortDirection offset limit textSearch", false],
  ["Aggregated_GetDatapointsSummary", "Retrieve statistics about a subset of datapoints for a timeframe", "GET", "/aggregated/summary/datapoints", "", "timeFrame! type! fromDay toDay status tag favourite sortBy sortDirection offset limit groupId textSearch", false],
  ["Aggregated_GetGroupsSummary", "Retrieve statistics about a subset of groups for a timeframe", "GET", "/aggregated/summary/groups", "", "timeFrame! fromDay toDay status tag favourite sortBy sortDirection offset limit textSearch", false],
  ["ClickStream_Get", "Retrieve the latest list of events of this account", "GET", "/clickstream", "", "group datapoint conversion pageSize filter", false],
  ["Conversions_Get", "Retrieve a list of conversions", "GET", "/conversions", "", "offset limit status textSearch createdAfter createdBefore", false],
  ["Conversions_Put", "Create a conversion", "POST", "/conversions", "", "", true],
  ["Conversions_GetStatisticsAllList", "Retrieve statistics about all conversions grouped by temporal entity", "GET", "/conversions/aggregated/list", "", "timeFrame! fromDay toDay status groupBy", false],
  ["Conversions_Count", "Retrieve a count of conversions", "GET", "/conversions/count", "", "status textSearch createdAfter createdBefore", false],
  ["Conversions_Delete", "Delete conversion specified by id", "DELETE", "/conversions/{conversionId}", "conversionId", "", false],
  ["get_conversions_conversionId", "Retrieve conversion specified by id", "GET", "/conversions/{conversionId}", "conversionId", "", false],
  ["Conversions_Post", "Update conversion specified by id", "POST", "/conversions/{conversionId}", "conversionId", "", true],
  ["Conversions_GetStatisticsSingle", "Retrieve statistics about this conversion for a timeframe", "GET", "/conversions/{conversionId}/aggregated", "conversionId", "timeFrame! fromDay toDay tag favourite hourly", false],
  ["Conversions_GetStatisticsList", "Retrieve statistics about this conversion grouped by temporal entity", "GET", "/conversions/{conversionId}/aggregated/list", "conversionId", "timeFrame! fromDay toDay groupBy", false],
  ["Conversions_GetDatapoints", "Retrieve a list of datapoints connected to this conversion", "GET", "/conversions/{conversionId}/datapoints", "conversionId", "offset limit type status tags textSearch createdAfter createdBefore", false],
  ["put_conversions_conversionId_datapoints_batch_patch", "Modify the association between a conversion and multiple datapoints", "PUT", "/conversions/{conversionId}/datapoints/batch/patch", "conversionId", "", true],
  ["Conversions_GetDatapointsCount", "Retrieve a count of datapoints connected to this conversion", "GET", "/conversions/{conversionId}/datapoints/count", "conversionId", "type status tags textSearch createdAfter createdBefore", false],
  ["Conversions_Patch", "Modify the association between a conversion and a datapoint", "PUT", "/conversions/{conversionId}/datapoints/patch", "conversionId", "", true],
  ["Conversions_GetHits", "Retrieve the list of events related to this conversion", "GET", "/conversions/{conversionId}/hits", "conversionId", "timeframe! limit offset fromDay toDay filter", false],
  ["Conversions_PatchNotes", "Fast patch the notes field of a conversion", "PUT", "/conversions/{conversionId}/notes", "conversionId", "", true],
  ["DataPoints_Get", "List of all the datapoints associated to the user", "GET", "/datapoints", "", "offset limit type status tags textSearch onlyFavorites sortBy sortDirection createdAfter createdBefore", false],
  ["DataPoints_Put", "Create a datapoint", "POST", "/datapoints", "", "", true],
  ["DataPoints_GetStatisticsAggregatedSingle", "Retrieve statistics about this customer for a timeframe by groups", "GET", "/datapoints/aggregated", "", "timeFrame! type fromDay toDay hourly status tag favourite", false],
  ["DataPoints_GetStatisticsAllList", "Retrieve statistics about all datapoints grouped by temporal entity", "GET", "/datapoints/aggregated/list", "", "type! timeFrame! fromDay toDay status tag favourite groupBy", false],
  ["DataPoints_BatchDelete", "Delete multiple datapoints", "DELETE", "/datapoints/batch", "", "", true],
  ["DataPoints_BatchPost", "Update multiple datapoints", "POST", "/datapoints/batch", "", "", true],
  ["DataPoints_BatchPut", "Create multiple datapoints", "PUT", "/datapoints/batch", "", "", true],
  ["DataPoints_Count", "Count the datapoints associated to the user", "GET", "/datapoints/count", "", "type status tags textSearch onlyFavorites createdAfter createdBefore", false],
  ["DataPoints_Delete", "Delete a datapoint", "DELETE", "/datapoints/{id}", "id", "", false],
  ["get_datapoints_id", "Get a datapoint", "GET", "/datapoints/{id}", "id", "", false],
  ["DataPoints_Post", "Update a datapoint", "POST", "/datapoints/{id}", "id", "", true],
  ["DataPoints_GetStatisticsSingle", "Retrieve statistics about this datapoint for a timeframe", "GET", "/datapoints/{id}/aggregated", "id", "timeFrame! fromDay toDay hourly", false],
  ["DataPoints_GetStatisticsList", "Retrieve statistics about this datapoint grouped by temporal entity", "GET", "/datapoints/{id}/aggregated/list", "id", "timeFrame! fromDay toDay groupBy", false],
  ["DataPoints_PatchFavourite", "Fast switch the favourite field of a datapoint", "PUT", "/datapoints/{id}/favourite", "id", "", false],
  ["DataPoints_GetHits", "Retrieve the list of events related to this datapoint", "GET", "/datapoints/{id}/hits", "id", "timeframe! limit offset fromDay toDay filter", false],
  ["DataPoints_PatchNotes", "Fast patch the notes field of a datapoint", "PUT", "/datapoints/{id}/notes", "id", "", true],
  ["Domains_Get", "Retrieve a list of domains", "GET", "/domains", "", "offset limit type name", false],
  ["Domains_Put", "Create a domain", "POST", "/domains", "", "", true],
  ["Domains_Count", "Retrieve count of domains", "GET", "/domains/count", "", "type name", false],
  ["Domains_Delete", "Delete a domain", "DELETE", "/domains/{id}", "id", "", false],
  ["get_domains_id", "Get a domain", "GET", "/domains/{id}", "id", "", false],
  ["Domains_Update", "Update a domain", "POST", "/domains/{id}", "id", "", true],
  ["Groups_Get", "List of all the groups associated to the user", "GET", "/groups", "", "offset limit status tags textSearch createdAfter createdBefore write", false],
  ["Groups_Put", "Create a group", "POST", "/groups", "", "", true],
  ["Groups_GetStatisticsAggregatedSingle", "Retrieve statistics about this customer for a timeframe by groups", "GET", "/groups/aggregated", "", "timeFrame! fromDay toDay hourly status tag favourite", false],
  ["Groups_GetStatisticsAllList", "Retrieve statistics about all groups grouped by temporal entity", "GET", "/groups/aggregated/list", "", "timeFrame! fromDay toDay status tag favourite groupBy", false],
  ["Groups_Count", "Count the groups associated to the user", "GET", "/groups/count", "", "status tags textSearch createdAfter createdBefore write", false],
  ["Groups_Delete", "Delete group specified by id", "DELETE", "/groups/{id}", "id", "", false],
  ["get_groups_id", "Get a group", "GET", "/groups/{id}", "id", "", false],
  ["Groups_Post", "Update a group", "POST", "/groups/{id}", "id", "", true],
  ["Groups_GetStatisticsSingle", "Retrieve statistics about this group for a timeframe", "GET", "/groups/{id}/aggregated", "id", "timeFrame! fromDay toDay hourly", false],
  ["Groups_GetStatisticsList", "Retrieve statistics about this group grouped by temporal entity", "GET", "/groups/{id}/aggregated/list", "id", "timeFrame! fromDay toDay groupBy", false],
  ["Groups_GetDatapointsSummary", "Retrieve statistics about a subset of datapoints of a group", "GET", "/groups/{id}/aggregated/summary", "id", "timeFrame! type fromDay toDay status tag favourite sortBy sortDirection offset limit textSearch", false],
  ["Groups_GetDatapoints", "List of all the datapoints associated to the user in this group", "GET", "/groups/{id}/datapoints", "id", "offset limit type status tags textSearch onlyFavorites sortBy sortDirection createdAfter createdBefore", false],
  ["Groups_PutDatapoint", "Create a datapoint in this group", "POST", "/groups/{id}/datapoints", "id", "", true],
  ["Groups_GetDatapointsCount", "Count the datapoints associated to the user in this group", "GET", "/groups/{id}/datapoints/count", "id", "type status tags textSearch onlyFavorites createdAfter createdBefore", false],
  ["Groups_PatchFavourite", "Fast switch the favourite field of a group", "PUT", "/groups/{id}/favourite", "id", "", false],
  ["Groups_GetHits", "Retrieve the list of events related to this group", "GET", "/groups/{id}/hits", "id", "timeframe! limit offset fromDay toDay filter", false],
  ["Groups_PatchNotes", "Fast patch the notes field of a group", "PUT", "/groups/{id}/notes", "id", "", true],
  ["Hits_GetHits", "Retrieve the list of events related to this account", "GET", "/hits", "", "timeframe! limit offset fromDay toDay filter", false],
  ["Me_GetMe", "Retrieve current account data", "GET", "/me", "", "", false],
  ["Me_GetMePlan", "Retrieve current account plan", "GET", "/me/plan", "", "", false],
  ["Retargeting_Get", "List of all the retargeting scripts associated to the user", "GET", "/retargeting", "", "offset limit", false],
  ["Retargeting_Put", "Creates a retargeting script", "POST", "/retargeting", "", "", true],
  ["Retargeting_Count", "Retrieve count of retargeting scripts", "GET", "/retargeting/count", "", "", false],
  ["Retargeting_Delete", "Deletes a retargeting script (and remove associations)", "DELETE", "/retargeting/{id}", "id", "", false],
  ["get_retargeting_id", "Get a retargeting script object", "GET", "/retargeting/{id}", "id", "", false],
  ["Retargeting_Post", "Updates a retargeting script", "POST", "/retargeting/{id}", "id", "", true],
  ["Retargeting_GetDatapoints", "List of all the datapoints associated to the retargeting script", "GET", "/retargeting/{id}/datapoints", "id", "offset limit status tags textSearch onlyFavorites sortBy sortDirection createdAfter createdBefore", false],
  ["Retargeting_GetDatapointsCount", "Count the datapoints associated to the retargeting script", "GET", "/retargeting/{id}/datapoints/count", "id", "status tags textSearch onlyFavorites createdAfter createdBefore", false],
  ["Tags_Get", "List of all the tags associated to the user", "GET", "/tags", "", "offset limit name datapoints groups type", false],
  ["Tags_Put", "Create a tag", "POST", "/tags", "", "", true],
  ["Tags_Count", "Count the tags associated to the user", "GET", "/tags/count", "", "name datapoints groups type", false],
  ["Tags_Delete", "Delete a tag", "DELETE", "/tags/{tagId}", "tagId", "", false],
  ["get_tags_tagId", "Retrieve a tag", "GET", "/tags/{tagId}", "tagId", "", false],
  ["Tags_DeleteRelatedDatapoints", "Delete the association of this tag with all datapoints", "DELETE", "/tags/{tagId}/datapoints", "tagId", "", false],
  ["Tags_GetDatapoints", "List of all the datapoints associated to the user filtered by this tag", "GET", "/tags/{tagId}/datapoints", "tagId", "offset limit type status textSearch createdAfter createdBefore", false],
  ["Tags_GetDatapointsCount", "Count the datapoints associated to the user filtered by this tag", "GET", "/tags/{tagId}/datapoints/count", "tagId", "type status textSearch createdAfter createdBefore", false],
  ["Tags_PatchDataPoint", "Associate/Deassociate a tag with a datapoint", "PUT", "/tags/{tagId}/datapoints/patch", "tagId", "", true],
  ["Tags_DeleteRelatedGroups", "Delete the association of this tag with all groups", "DELETE", "/tags/{tagId}/groups", "tagId", "", false],
  ["Tags_GetGroups", "List of all the groups associated to the user filtered by this tag", "GET", "/tags/{tagId}/groups", "tagId", "offset limit status textSearch createdAfter createdBefore", false],
  ["Tags_GetGroupsCount", "Count the groups associated to the user filtered by this tag", "GET", "/tags/{tagId}/groups/count", "tagId", "status textSearch createdAfter createdBefore", false],
  ["Tags_PatchGroup", "Associate/Deassociate a tag with a group", "PUT", "/tags/{tagId}/groups/patch", "tagId", "", true],
  ["Tags_PatchTagName", "Fast patch a tag name", "PUT", "/tags/{tagId}/name", "tagId", "", true],
];

const SCALAR = z.union([z.string(), z.number(), z.boolean()]);

function splitList(value: string): string[] {
  const trimmed = value.trim();
  return trimmed.length === 0 ? [] : trimmed.split(/\s+/);
}

function buildInputSchema(row: ToolRow): z.ZodType<McpToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};

  const pathParams = splitList(row[4]);
  if (pathParams.length > 0) {
    const entries = pathParams.map((name) => [name, z.string().min(1)] as const);
    shape.params = z.object(Object.fromEntries(entries)).strict();
  }

  const queryParams = splitList(row[5]);
  if (queryParams.length > 0) {
    const entries = queryParams.map((raw) => {
      const required = raw.endsWith("!");
      const name = required ? raw.slice(0, -1) : raw;
      return [name, required ? SCALAR : SCALAR.optional()] as const;
    });
    shape.query = z.object(Object.fromEntries(entries)).strict();
  }

  if (row[6]) {
    shape.body = z.record(z.unknown());
  }

  return z.object(shape).strict();
}

export function createTool(row: ToolRow, options: ClientOptions = {}): McpTool {
  const schema = buildInputSchema(row);
  const client = new ClickMeterClient(options);
  const method = row[2].toUpperCase();
  return {
    name: row[0].toLowerCase(),
    description: row[1],
    method,
    path: row[3],
    operationId: row[0],
    inputSchema: schema,
    handler: async (raw: McpToolInput): Promise<unknown> => {
      const input = schema.parse(raw);
      return client.request(method, row[3], {
        params: input.params,
        query: input.query,
        body: input.body,
      });
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return TOOL_ROWS.map((row) => createTool(row, options));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
