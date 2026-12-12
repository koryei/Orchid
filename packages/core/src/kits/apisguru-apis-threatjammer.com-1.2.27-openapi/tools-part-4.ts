/**
 * Tool table, part 4: source, token and user-agent operations.
 */
import { z } from "zod";
import { MAX_TEXT, PAGE_PARAMS, text } from "./mcp-params";
import { def } from "./tool-def";
import type { ToolDefinition } from "./tool-def";

/** Time range code of the source list endpoints. */
const TIME_RANGE = z
  .enum(["1H", "6H", "12H", "1D", "7D", "30D", "90D", "180D", "365D"])
  .describe("Time range code");

/** Source, token and user-agent tool rows. */
export const PART_4: readonly ToolDefinition[] = [
  def("get_all_sources", "GET", "/v1/source/ip", "get_all_sources_v1_source_ip_get", "List every IP source list available for the subscription."),
  def("get_source", "GET", "/v1/source/ip/{source}", "get_source_info_v1_source_ip__source__get", "Get the metadata of one IP source list.", [
    { key: "source", location: "path", schema: text("Source code name, uppercase letters, digits and underscores") },
  ]),
  def("get_source_time_range", "GET", "/v1/source/ip/{source}/range/{time_range}", "get_source_and_timerange_info_v1_source_ip__source__range__time_range__get", "Get the metadata of a source list for one time range.", [
    { key: "source", location: "path", schema: text("Source code name") },
    { key: "time_range", location: "path", schema: TIME_RANGE },
  ]),

  def("query_token_info", "GET", "/v1/token", "query_token_info_v1_token_get", "Get the quota and status information of the current token."),
  def("query_token_activity", "GET", "/v1/token/activity", "query_token_activity_v1_token_activity_get", "List the activity events of the current token.", [...PAGE_PARAMS]),

  def("parse_user_agents", "POST", "/v1/ua", "parse_user_agents_v1_ua_post", "Parse a list of User Agent strings.", [
    { key: "user_agents", location: "body", schema: z.array(z.string().max(MAX_TEXT)).min(1).max(100).describe("User Agent strings") },
  ]),
  def("parse_user_agents_csv", "POST", "/v1/ua/csv", "parse_user_agents_csv_v1_ua_csv_post", "Parse User Agent strings uploaded as CSV.", [
    { key: "csv_file", location: "form", schema: z.instanceof(Blob).describe("CSV file with User Agent strings") },
  ]),
  def("get_user_agent_device", "GET", "/v1/ua/device/{code}", "query_device_by_code_v1_ua_device__code__get", "Get the device details of a User Agent.", [
    { key: "code", location: "path", schema: text("Device code") },
  ]),
  def("get_user_agent_family", "GET", "/v1/ua/family/{code}", "query_family_by_code_v1_ua_family__code__get", "Get the family details of a User Agent.", [
    { key: "code", location: "path", schema: text("Family code") },
  ]),
  def("get_user_agent_os", "GET", "/v1/ua/os/{code}", "query_os_by_code_v1_ua_os__code__get", "Get the operating system details of a User Agent.", [
    { key: "code", location: "path", schema: text("Operating system code") },
  ]),
  def("get_user_agent_type", "GET", "/v1/ua/type/{code}", "query_type_by_code_v1_ua_type__code__get", "Get the type details of a User Agent.", [
    { key: "code", location: "path", schema: text("Type code") },
  ]),
  def("get_user_agent_vendor", "GET", "/v1/ua/vendor/{code}", "query_vendor_by_code_v1_ua_vendor__code__get", "Get the vendor details of a User Agent.", [
    { key: "code", location: "path", schema: text("Vendor code") },
  ]),
  def("parse_user_agent", "GET", "/v1/ua/{user_agent_urlencoded}", "parse_user_agent_v1_ua__user_agent_urlencoded__get", "Parse a single URL-encoded User Agent string.", [
    { key: "user_agent_urlencoded", location: "path", schema: text("URL-encoded User Agent string") },
  ]),
];
