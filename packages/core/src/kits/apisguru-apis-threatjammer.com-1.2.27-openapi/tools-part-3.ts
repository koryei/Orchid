/**
 * Tool table, part 3: geo, log and origin operations.
 */
import { z } from "zod";
import {
  ANALYSIS_PARAMS,
  MAX_ARRAY,
  MAX_TEXT,
  ORIGIN_QUERY,
  ORIGIN_TOKEN_ID,
  PAGE_PARAMS,
  flag,
  json,
  num,
  text,
  uuid,
} from "./mcp-params";
import { def } from "./tool-def";
import type { ToolDefinition } from "./tool-def";

/** Origin status values accepted by the status endpoints. */
const ORIGIN_STATUS = z.enum(["pass", "block", "challenge", "bypass", "ignore"]);

/** Geo, log and origin tool rows. */
export const PART_3: readonly ToolDefinition[] = [
  def("geolocate_ip_set", "POST", "/v1/geo", "geolocate_ip_set_v1_geo_post", "Geolocation of a list of IP addresses.", [
    { key: "addresses", location: "body", schema: z.array(z.string().max(MAX_TEXT)).min(1).max(MAX_ARRAY).describe("IP addresses to geolocate") },
  ]),
  def("geolocate_ip_set_csv", "POST", "/v1/geo/csv", "assess_ip_set_csv_v1_geo_csv_post", "Geolocation of IP addresses uploaded as CSV.", [
    { key: "csv_file", location: "form", schema: z.instanceof(Blob).describe("CSV file with IP addresses") },
    { key: "strict_parse", location: "query", schema: flag("Fail on malformed addresses").optional() },
  ]),
  def("geolocate_ip", "GET", "/v1/geo/{ip_address}", "geolocate_ip_v1_geo__ip_address__get", "Geolocation of a single IP address.", [
    { key: "ip_address", location: "path", schema: text("IPv4 or IPv6 address") },
  ]),

  def("get_ip_log_by_id", "GET", "/v1/log/ip/id/{logchange_id}", "log_change_id_v1_log_ip_id__logchange_id__get", "Get one IP change log event by identifier.", [
    { key: "logchange_id", location: "path", schema: num("Log change identifier") },
  ]),
  def("get_ip_logs", "GET", "/v1/log/ip/{ip_address}", "logchanges_ip_v1_log_ip__ip_address__get", "List the changes logged for an IP address.", [
    { key: "ip_address", location: "path", schema: text("Public IPv4 or IPv6 address") },
    { key: "dataset", location: "query", schema: text("Dataset filter").optional() },
    { key: "logged_after", location: "query", schema: num("Only entries logged after this UNIX timestamp").optional() },
  ]),

  def("get_origin", "GET", "/v1/origin", "query_origin_information_v1_origin_get", "Get the information of an origin of the user.", [ORIGIN_QUERY]),
  def("update_origin", "PUT", "/v1/origin", "update_configuration_origin_v1_origin_put", "Update the configuration metadata of an origin.", [
    { key: "origin", location: "body", schema: text("Origin site to modify") },
    { key: "config", location: "body", schema: json("Configuration key/value pairs to store").optional() },
  ]),
  def("get_origin_addresses", "GET", "/v1/origin/addresses", "query_origin_address_status_information_v1_origin_addresses_get", "List the address statuses of an origin.", [ORIGIN_QUERY, ...PAGE_PARAMS]),
  def("get_all_origins", "GET", "/v1/origin/all", "query_all_origin_information_v1_origin_all_get", "List every origin of the user."),
  def("get_origin_client_analysis", "GET", "/v1/origin/client/analysis", "query_origin_traffic_client_v1_origin_client_analysis_get", "Client type analysis of the traffic of an origin.", [...ANALYSIS_PARAMS]),
  def("get_origin_cookies", "GET", "/v1/origin/cookies", "query_origin_cookie_id_status_information_v1_origin_cookies_get", "List the tracking cookie statuses of an origin.", [ORIGIN_QUERY, ...PAGE_PARAMS]),
  def("get_origin_scripts", "GET", "/v1/origin/scripts", "query_origin_scripts_v1_origin_scripts_get", "Get the integration code snippets of an origin.", [ORIGIN_QUERY]),
  def("query_origin_status", "POST", "/v1/origin/status", "query_origin_status_v1_origin_status_post", "Get the current cookie and address status of an origin.", [
    ORIGIN_QUERY,
    { key: "address", location: "body", schema: text("IP address to query").optional() },
    { key: "cookie_id", location: "body", schema: uuid("Cookie identifier to query").optional() },
  ]),
  def("update_origin_status", "PUT", "/v1/origin/status", "update_origin_status_v1_origin_status_put", "Update the status of an origin event.", [
    ORIGIN_QUERY,
    { key: "log_id", location: "body", schema: uuid("Origin log identifier").optional() },
    { key: "scope", location: "body", schema: z.enum(["address_and_cookie", "address", "cookie"]).describe("Scope of the change").optional() },
    { key: "status", location: "body", schema: ORIGIN_STATUS.describe("New status").optional() },
  ]),
  def("get_origin_status_detail", "GET", "/v1/origin/status/detail/{status_id}", "query_origin_status_detail_v1_origin_status_detail__status_id__get", "Get the description of one origin status.", [
    { key: "status_id", location: "path", schema: ORIGIN_STATUS.describe("Status identifier") },
  ]),
  def("get_origin_status_details", "GET", "/v1/origin/status/details", "query_origin_status_details_v1_origin_status_details_get", "List every origin status with its description."),
  def("get_origin_traffic_analysis", "GET", "/v1/origin/traffic/analysis", "query_origin_traffic_analysis_v1_origin_traffic_analysis_get", "Traffic analysis of an origin in a time range.", [...ANALYSIS_PARAMS]),

  def("delete_origin_token", "DELETE", "/v1/origin_token", "delete_token_v1_origin_token_delete", "Delete a disabled origin token.", [ORIGIN_TOKEN_ID]),
  def("get_origin_token_info", "POST", "/v1/origin_token", "query_origin_token_info_v1_origin_token_post", "Get the information of one origin token.", [ORIGIN_TOKEN_ID]),
  def("get_all_origin_tokens", "GET", "/v1/origin_token/all", "query_all_origin_tokens_in_the_region_v1_origin_token_all_get", "List every origin token of the user."),
  def("disable_origin_token", "PUT", "/v1/origin_token/disable", "disable_origin_token_v1_origin_token_disable_put", "Disable an origin token.", [ORIGIN_TOKEN_ID]),
  def("enable_origin_token", "PUT", "/v1/origin_token/enable", "enable_origin_token_v1_origin_token_enable_put", "Enable an origin token.", [ORIGIN_TOKEN_ID]),
  def("create_origin_token", "POST", "/v1/origin_token/new", "create_a_new_origin_token_v1_origin_token_new_post", "Create a new origin token for an origin.", [
    { key: "origin", location: "body", schema: text("Protocol and domain, e.g. https://example.com") },
  ]),
];
