/**
 * Route table, part 2 of 2: buyer filter sets and their metrics.
 *
 * Same row format as part 1: method, path template, MCP tool name and the
 * query parameters of the operation beyond its path placeholders.
 */
import { defineRows } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/routes";

/** Second half of the Ad Exchange Buyer API II route table. */
export const ROUTES_PART_2 = defineRows([
  ["GET", "/v2beta1/{filterSetName}/bidResponseErrors", "buyers_filterSets_bidResponseErrors_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/bidResponsesWithoutBids", "buyers_filterSets_bidResponsesWithoutBids_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/filteredBidRequests", "buyers_filterSets_filteredBidRequests_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/filteredBids", "buyers_filterSets_filteredBids_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/creatives", "buyers_filterSets_filteredBids_creatives_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/details", "buyers_filterSets_filteredBids_details_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/impressionMetrics", "buyers_filterSets_impressionMetrics_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/losingBids", "buyers_filterSets_losingBids_list", "page"],
  ["GET", "/v2beta1/{filterSetName}/nonBillableWinningBids", "buyers_filterSets_nonBillableWinningBids_list", "page"],
  ["DELETE", "/v2beta1/{name}", "buyers_filterSets_delete", "gq"],
  ["GET", "/v2beta1/{name}", "buyers_filterSets_get", "gq"],
  ["GET", "/v2beta1/{ownerName}/filterSets", "buyers_filterSets_list", "page"],
  ["POST", "/v2beta1/{ownerName}/filterSets", "buyers_filterSets_create", "gq,isTransient"],
]);
