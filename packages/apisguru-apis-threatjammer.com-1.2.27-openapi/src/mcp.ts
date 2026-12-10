import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type QueryValue,
  type RequestOptions,
  type RequestSpec,
} from "./client";
import { assertSafeKey, inspectJsonPayload, redactToken } from "./security";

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

/** Semantic MCP server exposing every operation of the ThreatJammer User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-threatjammer.com-1.2.27-openapi";
const SERVER_VERSION = "1.2.27";

/** Longest accepted free-form string parameter. */
const MAX_TEXT = 2_048;
/** Longest accepted array parameter. */
const MAX_ARRAY = 500;

type ParamLocation = "path" | "query" | "body" | "form";

interface ParamDef {
  readonly key: string;
  readonly location: ParamLocation;
  readonly schema: z.ZodTypeAny;
}

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params: readonly ParamDef[];
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const text = (label: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(MAX_TEXT)
    .refine((value: string): boolean => !CONTROL_CHARS.test(value), "Control characters are not allowed")
    .describe(label);
const uuid = (label: string): z.ZodString => z.string().uuid().describe(label);
const num = (label: string): z.ZodNumber => z.number().int().describe(label);
const flag = (label: string): z.ZodBoolean => z.boolean().describe(label);

const json = (label: string): z.ZodTypeAny =>
  z
    .record(z.unknown())
    .superRefine((value: Record<string, unknown>, ctx: z.RefinementCtx): void => {
      const problem = inspectJsonPayload(value);
      if (problem !== null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }
    })
    .describe(label);

const RESOURCE_TYPE = z
  .enum(["cidr", "country", "continent", "as", "datacenter", "useragent"])
  .describe("Resource type filter of the list");

const ADDRESS = text("Public IPv4 or IPv6 address");

const PAGE_PARAMS: readonly ParamDef[] = [
  { key: "page", location: "query", schema: num("Page number, first page is 1").optional() },
  { key: "page_size", location: "query", schema: num("Number of items per page").optional() },
];

const ALLOWLIST_ID: ParamDef = { key: "allowlist_id", location: "path", schema: uuid("Allowlist identifier") };
const DENYLIST_ID: ParamDef = { key: "denylist_id", location: "path", schema: uuid("Denylist identifier") };

const LIST_UPDATE_BODY: readonly ParamDef[] = [
  { key: "name", location: "body", schema: text("Human readable name of the list").optional() },
  { key: "description", location: "body", schema: text("Long description of the list").optional() },
  { key: "tags", location: "body", schema: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).describe("Tags of the list").optional() },
  { key: "ttl", location: "body", schema: num("Time to live in seconds").optional() },
];

const LIST_CONTENT_BODY: readonly ParamDef[] = [
  { key: "append", location: "body", schema: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).describe("Items to add").optional() },
  { key: "remove", location: "body", schema: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).describe("Items to remove").optional() },
];

const LIST_ORIGIN_BODY: readonly ParamDef[] = [
  { key: "origin", location: "body", schema: text("Protocol and domain of the origin") },
  {
    key: "status",
    location: "body",
    schema: z.enum(["ACTIVE", "INACTIVE", "DELETED"]).describe("New status of the origin"),
  },
  { key: "ttl", location: "body", schema: num("Time to live of the origin in seconds").optional() },
];

const PUBLIC_STATUS_BODY: readonly ParamDef[] = [
  { key: "status", location: "body", schema: z.enum(["ACTIVE", "INACTIVE"]).describe("New status of the list") },
  { key: "expiry", location: "body", schema: num("Expiry as UNIX timestamp in seconds").optional() },
];

const ORIGIN_QUERY: ParamDef = { key: "query", location: "query", schema: text("Origin, e.g. https://example.com") };

const ANALYSIS_PARAMS: readonly ParamDef[] = [
  ORIGIN_QUERY,
  { key: "interval", location: "query", schema: z.enum(["HOURLY"]).describe("Aggregation interval") },
  { key: "from_timestamp", location: "query", schema: num("Start of the analysis in UNIX milliseconds") },
  {
    key: "to_timestamp",
    location: "query",
    schema: num("End of the analysis in UNIX milliseconds").optional(),
  },
];

const ORIGIN_TOKEN_ID: ParamDef = {
  key: "origin_token_id",
  location: "body",
  schema: text("Identifier of the origin token"),
};

function def(
  name: string,
  method: string,
  path: string,
  operationId: string,
  description: string,
  params: readonly ParamDef[] = []
): ToolDefinition {
  return { name, method, path, operationId, description, params };
}

const TOOL_DEFS: readonly ToolDefinition[] = [
  def("create_private_allowlist", "POST", "/v1/allowlist/private", "create_private_allowlist_of_the_user_v1_allowlist_private_post", "Create a private allowlist bound to the user.", [
    { key: "payload", location: "body", schema: json("Allowlist creation payload") },
  ]),
  def("get_all_private_allowlists", "GET", "/v1/allowlist/private/all", "get_all_private_allowlists_v1_allowlist_private_all_get", "List every private allowlist of the user."),
  def("get_private_allowlists_by_resource_type", "GET", "/v1/allowlist/private/all/{resource_type}", "get_all_private_allowlists_by_resource_type_v1_allowlist_private_all__resource_type__get", "List private allowlists filtered by resource type.", [
    { key: "resource_type", location: "path", schema: RESOURCE_TYPE },
  ]),
  def("query_private_allowlists_by_ip", "GET", "/v1/allowlist/private/ip/{address}", "query_resource_denylists_v1_allowlist_private_ip__address__get", "Private allowlists containing the given IP address.", [
    { key: "address", location: "path", schema: ADDRESS },
  ]),
  def("delete_private_allowlist", "DELETE", "/v1/allowlist/private/{allowlist_id}", "delete_the_allowlist_v1_allowlist_private__allowlist_id__delete", "Delete a private allowlist of the user.", [ALLOWLIST_ID]),
  def("get_private_allowlist", "GET", "/v1/allowlist/private/{allowlist_id}", "get_single_allowlist_v1_allowlist_private__allowlist_id__get", "Get the details of one private allowlist.", [ALLOWLIST_ID]),
  def("update_private_allowlist", "PUT", "/v1/allowlist/private/{allowlist_id}", "update_private_allowlist_of_the_user_v1_allowlist_private__allowlist_id__put", "Update the metadata of a private allowlist.", [ALLOWLIST_ID, ...LIST_UPDATE_BODY]),
  def("delete_private_allowlist_content", "DELETE", "/v1/allowlist/private/{allowlist_id}/content", "delete_the_allowlist_content_v1_allowlist_private__allowlist_id__content_delete", "Remove all the content of a private allowlist.", [ALLOWLIST_ID]),
  def("get_private_allowlist_content", "GET", "/v1/allowlist/private/{allowlist_id}/content", "get_allowlist_content_v1_allowlist_private__allowlist_id__content_get", "Read the paginated content of a private allowlist.", [ALLOWLIST_ID, ...PAGE_PARAMS]),
  def("update_private_allowlist_content", "PUT", "/v1/allowlist/private/{allowlist_id}/content", "update_private_content_of_the_allowlist_of_the_user_v1_allowlist_private__allowlist_id__content_put", "Add or remove entries of a private allowlist.", [ALLOWLIST_ID, ...LIST_CONTENT_BODY]),
  def("change_private_allowlist_origin_status", "PUT", "/v1/allowlist/private/{allowlist_id}/origin", "change_status_of_the_origin_allowlist_v1_allowlist_private__allowlist_id__origin_put", "Toggle the status of an origin in a private allowlist.", [ALLOWLIST_ID, ...LIST_ORIGIN_BODY]),

  def("get_all_public_allowlists", "GET", "/v1/allowlist/public/all", "get_all_public_allowlists_v1_allowlist_public_all_get", "List every public allowlist available."),
  def("get_public_allowlists_by_resource_type", "GET", "/v1/allowlist/public/all/{resource_type}", "get_all_public_allowlists_by_resource_type_v1_allowlist_public_all__resource_type__get", "List public allowlists filtered by resource type.", [
    { key: "resource_type", location: "path", schema: RESOURCE_TYPE },
  ]),
  def("query_public_allowlists_by_ip", "GET", "/v1/allowlist/public/ip/{address}", "query_resource_allowlists_v1_allowlist_public_ip__address__get", "Public allowlists containing the given IP address.", [
    { key: "address", location: "path", schema: ADDRESS },
  ]),
  def("get_owned_public_allowlists", "GET", "/v1/allowlist/public/owned", "get_public_allowlists_owned_by_the_user_v1_allowlist_public_owned_get", "List the public allowlists selected by the user."),
  def("get_owned_public_allowlists_by_resource_type", "GET", "/v1/allowlist/public/owned/{resource_type}", "get_all_owned_allowlists_by_resource_type_v1_allowlist_public_owned__resource_type__get", "List the owned public allowlists filtered by resource type.", [
    { key: "resource_type", location: "path", schema: RESOURCE_TYPE },
  ]),
  def("delete_public_allowlist", "DELETE", "/v1/allowlist/public/{allowlist_id}", "delete_the_allowlist_v1_allowlist_public__allowlist_id__delete", "Delete the binding between the user and a public allowlist.", [ALLOWLIST_ID]),
  def("get_public_allowlist", "GET", "/v1/allowlist/public/{allowlist_id}", "get_single_allowlist_v1_allowlist_public__allowlist_id__get", "Get the details of one public allowlist.", [ALLOWLIST_ID]),
  def("change_public_allowlist_status", "PUT", "/v1/allowlist/public/{allowlist_id}", "change_status_of_the_allowlist_v1_allowlist_public__allowlist_id__put", "Activate or deactivate a public allowlist.", [ALLOWLIST_ID, ...PUBLIC_STATUS_BODY]),
  def("change_public_allowlist_origin_status", "PUT", "/v1/allowlist/public/{allowlist_id}/origin", "change_status_of_the_origin_allowlist_v1_allowlist_public__allowlist_id__origin_put", "Toggle the status of an origin in a public allowlist.", [ALLOWLIST_ID, ...LIST_ORIGIN_BODY]),

  def("query_asn_by_ip", "GET", "/v1/asn/ip/{ip_address}", "query_IP_address_network_information_v1_asn_ip__ip_address__get", "Get the ASN prefix information of an IP address.", [
    { key: "ip_address", location: "path", schema: text("IPv4 or IPv6 address") },
  ]),
  def("query_asn_prefix", "POST", "/v1/asn/prefix", "query_asn_prefix_information_v1_asn_prefix_post", "Get the ASN prefix information of a CIDR.", [
    { key: "prefix", location: "body", schema: text("IPv4 or IPv6 CIDR") },
  ]),
  def("query_asn_registries", "GET", "/v1/asn/registry/all", "query_registry_names_v1_asn_registry_all_get", "List the Regional Internet Registries."),
  def("query_asn_registry", "GET", "/v1/asn/registry/{code}", "query_registry_by_the_name_v1_asn_registry__code__get", "Get one Regional Internet Registry by code.", [
    { key: "code", location: "path", schema: z.enum(["iana", "arin", "ripencc", "afrinic", "apnic", "lacnic"]).describe("Registry code") },
  ]),
  def("query_asn_statuses", "GET", "/v1/asn/status/all", "query_status_names_v1_asn_status_all_get", "List the registry object statuses."),
  def("query_asn_status", "GET", "/v1/asn/status/{code}", "query_status_by_the_name_v1_asn_status__code__get", "Get one registry object status by code.", [
    { key: "code", location: "path", schema: z.enum(["assigned", "reserved", "available", "allocated"]).describe("Status code") },
  ]),
  def("query_asn", "GET", "/v1/asn/{number}", "query_asn_v1_asn__number__get", "Get the details of an Autonomous System number.", [
    { key: "number", location: "path", schema: num("Autonomous System number") },
  ]),
  def("query_asn_prefixes", "GET", "/v1/asn/{number}/prefixes", "query_asn_prefixes_list_v1_asn__number__prefixes_get", "List the IPv4 and IPv6 prefixes of an ASN.", [
    { key: "number", location: "path", schema: num("Autonomous System number") },
  ]),

  def("assess_ip_set", "POST", "/v1/assess/ip", "assess_ip_set_v1_assess_ip_post", "Risk assessment of a list of IP addresses.", [
    { key: "addresses", location: "body", schema: z.array(z.string().max(MAX_TEXT)).min(1).max(MAX_ARRAY).describe("IP addresses to assess") },
  ]),
  def("assess_ip_set_csv", "POST", "/v1/assess/ip/csv", "assess_ip_set_csv_v1_assess_ip_csv_post", "Risk assessment of IP addresses uploaded as CSV.", [
    { key: "csv_file", location: "form", schema: z.instanceof(Blob).describe("CSV file with IP addresses") },
    { key: "strict_parse", location: "query", schema: flag("Fail on malformed addresses").optional() },
  ]),
  def("assess_ip", "GET", "/v1/assess/ip/{ip_address}", "assess_ip_v1_assess_ip__ip_address__get", "Risk assessment of a single IP address.", [
    { key: "ip_address", location: "path", schema: text("IPv4 or IPv6 address") },
  ]),

  def("query_datacenter_by_ip", "GET", "/v1/datacenter/ip/{ip_address}", "query_IP_address_network_information_v1_datacenter_ip__ip_address__get", "Datacenter prefix information of an IP address.", [
    { key: "ip_address", location: "path", schema: text("IPv4 or IPv6 address") },
  ]),
  def("query_datacenter_prefix", "POST", "/v1/datacenter/prefix", "query_datacenter_prefix_information_v1_datacenter_prefix_post", "Datacenter prefix information of a CIDR.", [
    { key: "prefix", location: "body", schema: text("IPv4 or IPv6 CIDR") },
  ]),
  def("query_datacenter", "GET", "/v1/datacenter/{datacenter_id}", "query_datacenter_v1_datacenter__datacenter_id__get", "Get the details of a datacenter.", [
    { key: "datacenter_id", location: "path", schema: text("Datacenter identifier") },
  ]),
  def("query_datacenter_prefixes", "GET", "/v1/datacenter/{datacenter_id}/prefixes", "query_datacenter_prefixes_list_v1_datacenter__datacenter_id__prefixes_get", "List the prefixes of a datacenter.", [
    { key: "datacenter_id", location: "path", schema: text("Datacenter identifier") },
  ]),

  def("query_datasets", "GET", "/v1/dataset/ip", "query_datataset_information_of_all_the_resource_types_v1_dataset_ip_get", "List every IP dataset available."),
  def("query_dataset", "GET", "/v1/dataset/ip/{name}", "query_datataset_information_of_the_resource_type_v1_dataset_ip__name__get", "Get the details of one IP dataset.", [
    { key: "name", location: "path", schema: text("Dataset code name, uppercase letters, digits and underscores") },
  ]),

  def("create_private_denylist", "POST", "/v1/denylist/private", "create_private_denylist_of_the_user_v1_denylist_private_post", "Create a private denylist bound to the user.", [
    { key: "payload", location: "body", schema: json("Denylist creation payload") },
  ]),
  def("get_all_private_denylists", "GET", "/v1/denylist/private/all", "get_all_private_denylists_v1_denylist_private_all_get", "List every private denylist of the user."),
  def("get_private_denylists_by_resource_type", "GET", "/v1/denylist/private/all/{resource_type}", "get_all_private_denylists_by_resource_type_v1_denylist_private_all__resource_type__get", "List private denylists filtered by resource type.", [
    { key: "resource_type", location: "path", schema: RESOURCE_TYPE },
  ]),
  def("query_private_denylists_by_ip", "GET", "/v1/denylist/private/ip/{address}", "query_resource_denylists_v1_denylist_private_ip__address__get", "Private denylists containing the given IP address.", [
    { key: "address", location: "path", schema: ADDRESS },
  ]),
  def("delete_private_denylist", "DELETE", "/v1/denylist/private/{denylist_id}", "delete_the_denylist_v1_denylist_private__denylist_id__delete", "Delete a private denylist of the user.", [DENYLIST_ID]),
  def("get_private_denylist", "GET", "/v1/denylist/private/{denylist_id}", "get_single_denylist_v1_denylist_private__denylist_id__get", "Get the details of one private denylist.", [DENYLIST_ID]),
  def("update_private_denylist", "PUT", "/v1/denylist/private/{denylist_id}", "update_private_denylist_of_the_user_v1_denylist_private__denylist_id__put", "Update the metadata of a private denylist.", [DENYLIST_ID, ...LIST_UPDATE_BODY]),
  def("delete_private_denylist_content", "DELETE", "/v1/denylist/private/{denylist_id}/content", "delete_the_denylist_content_v1_denylist_private__denylist_id__content_delete", "Remove all the content of a private denylist.", [DENYLIST_ID]),
  def("get_private_denylist_content", "GET", "/v1/denylist/private/{denylist_id}/content", "get_denylist_content_v1_denylist_private__denylist_id__content_get", "Read the paginated content of a private denylist.", [DENYLIST_ID, ...PAGE_PARAMS]),
  def("update_private_denylist_content", "PUT", "/v1/denylist/private/{denylist_id}/content", "update_private_content_of_the_denylist_of_the_user_v1_denylist_private__denylist_id__content_put", "Add or remove entries of a private denylist.", [DENYLIST_ID, ...LIST_CONTENT_BODY]),
  def("change_private_denylist_origin_status", "PUT", "/v1/denylist/private/{denylist_id}/origin", "change_status_of_the_origin_denylist_v1_denylist_private__denylist_id__origin_put", "Toggle the status of an origin in a private denylist.", [DENYLIST_ID, ...LIST_ORIGIN_BODY]),

  def("get_all_public_denylists", "GET", "/v1/denylist/public/all", "get_all_public_denylists_v1_denylist_public_all_get", "List every public denylist available."),
  def("get_public_denylists_by_resource_type", "GET", "/v1/denylist/public/all/{resource_type}", "get_all_public_denylists_by_resource_type_v1_denylist_public_all__resource_type__get", "List public denylists filtered by resource type.", [
    { key: "resource_type", location: "path", schema: RESOURCE_TYPE },
  ]),
  def("query_public_denylists_by_ip", "GET", "/v1/denylist/public/ip/{address}", "query_resource_denylists_v1_denylist_public_ip__address__get", "Public denylists containing the given IP address.", [
    { key: "address", location: "path", schema: ADDRESS },
  ]),
  def("get_owned_public_denylists", "GET", "/v1/denylist/public/owned", "get_public_denylists_owned_by_the_user_v1_denylist_public_owned_get", "List the public denylists selected by the user."),
  def("get_owned_public_denylists_by_resource_type", "GET", "/v1/denylist/public/owned/{resource_type}", "get_all_owned_denylists_by_resource_type_v1_denylist_public_owned__resource_type__get", "List the owned public denylists filtered by resource type.", [
    { key: "resource_type", location: "path", schema: RESOURCE_TYPE },
  ]),
  def("delete_public_denylist", "DELETE", "/v1/denylist/public/{denylist_id}", "delete_the_denylist_v1_denylist_public__denylist_id__delete", "Delete the binding between the user and a public denylist.", [DENYLIST_ID]),
  def("get_public_denylist", "GET", "/v1/denylist/public/{denylist_id}", "get_single_denylist_v1_denylist_public__denylist_id__get", "Get the details of one public denylist.", [DENYLIST_ID]),
  def("change_public_denylist_status", "PUT", "/v1/denylist/public/{denylist_id}", "change_status_of_the_denylist_v1_denylist_public__denylist_id__put", "Activate or deactivate a public denylist.", [DENYLIST_ID, ...PUBLIC_STATUS_BODY]),
  def("change_public_denylist_origin_status", "PUT", "/v1/denylist/public/{denylist_id}/origin", "change_status_of_the_origin_denylist_v1_denylist_public__denylist_id__origin_put", "Toggle the status of an origin in a public denylist.", [DENYLIST_ID, ...LIST_ORIGIN_BODY]),

  def("query_reported_ips", "GET", "/v1/denylist/reported/ip", "query_all_the_ip_addresses_reported_by_the_user_v1_denylist_reported_ip_get", "List the automatically reported IP addresses of the user.", [
    { key: "dataset", location: "query", schema: text("Dataset filter, uppercase letters, digits and underscores").optional() },
    { key: "reported_before", location: "query", schema: num("Only entries reported before this UNIX timestamp").optional() },
    { key: "reported_after", location: "query", schema: num("Only entries reported after this UNIX timestamp").optional() },
    { key: "expires_before", location: "query", schema: num("Only entries expiring before this UNIX timestamp").optional() },
    { key: "expires_after", location: "query", schema: num("Only entries expiring after this UNIX timestamp").optional() },
    { key: "greater_than", location: "query", schema: num("Minimum number of reports").optional() },
    { key: "less_than", location: "query", schema: num("Maximum number of reports").optional() },
    { key: "ip_protocol_version", location: "query", schema: z.enum(["ALL", "IPV4", "IPV6"]).describe("IP protocol filter").optional() },
    { key: "output_format", location: "query", schema: z.enum(["JSON", "CSV", "AWS-WAF"]).describe("Output format").optional() },
  ]),
  def("delete_all_reported_ips", "DELETE", "/v1/denylist/reported/ip/all", "delete_all_ip_addresses_reported_by_the_user_v1_denylist_reported_ip_all_delete", "Delete every automatically reported IP address."),
  def("delete_reported_ip", "DELETE", "/v1/denylist/reported/ip/{ip_address}", "delete_an_ip_address_reported_by_the_user_v1_denylist_reported_ip__ip_address__delete", "Delete one automatically reported IP address.", [
    { key: "ip_address", location: "path", schema: text("Public IPv4 or IPv6 address") },
  ]),
  def("get_reported_ip", "GET", "/v1/denylist/reported/ip/{ip_address}", "query_an_ip_addresses_reported_by_the_user_v1_denylist_reported_ip__ip_address__get", "Get the details of one automatically reported IP address.", [
    { key: "ip_address", location: "path", schema: text("Public IPv4 or IPv6 address") },
  ]),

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
    { key: "status", location: "body", schema: z.enum(["pass", "block", "challenge", "bypass", "ignore"]).describe("New status").optional() },
  ]),
  def("get_origin_status_detail", "GET", "/v1/origin/status/detail/{status_id}", "query_origin_status_detail_v1_origin_status_detail__status_id__get", "Get the description of one origin status.", [
    { key: "status_id", location: "path", schema: z.enum(["pass", "block", "challenge", "bypass", "ignore"]).describe("Status identifier") },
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

  def("get_all_sources", "GET", "/v1/source/ip", "get_all_sources_v1_source_ip_get", "List every IP source list available for the subscription."),
  def("get_source", "GET", "/v1/source/ip/{source}", "get_source_info_v1_source_ip__source__get", "Get the metadata of one IP source list.", [
    { key: "source", location: "path", schema: text("Source code name, uppercase letters, digits and underscores") },
  ]),
  def("get_source_time_range", "GET", "/v1/source/ip/{source}/range/{time_range}", "get_source_and_timerange_info_v1_source_ip__source__range__time_range__get", "Get the metadata of a source list for one time range.", [
    { key: "source", location: "path", schema: text("Source code name") },
    { key: "time_range", location: "path", schema: z.enum(["1H", "6H", "12H", "1D", "7D", "30D", "90D", "180D", "365D"]).describe("Time range code") },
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

function textResult(data: unknown): McpToolResult {
  const textValue = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: textValue }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactToken(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function inputSchemaOf(params: readonly ParamDef[]): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of params) {
    assertSafeKey(param.key);
    shape[param.key] = param.schema;
  }
  return z.object(shape).strict();
}

function buildSpec(
  method: string,
  path: string,
  params: readonly ParamDef[],
  input: Record<string, unknown>
): RequestSpec {
  const pathParams: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  const bodyFields: Record<string, unknown> = {};
  const bodyKeys: string[] = [];
  let form: FormData | undefined;

  for (const param of params) {
    const value = input[param.key];
    if (value === undefined) {
      continue;
    }
    assertSafeKey(param.key);
    if (param.location === "path") {
      if (typeof value === "string" || typeof value === "number") {
        pathParams[param.key] = value;
      }
    } else if (param.location === "query") {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[param.key] = value;
      }
    } else if (param.location === "body") {
      bodyFields[param.key] = value;
      bodyKeys.push(param.key);
    } else if (value instanceof Blob) {
      form = new FormData();
      form.set("csv_file", value);
    }
  }

  let body: unknown;
  if (bodyKeys.length === 1) {
    const only = bodyKeys[0];
    body = only === undefined ? undefined : bodyFields[only];
  } else if (bodyKeys.length > 1) {
    body = bodyFields;
  }

  return { method, path, pathParams, query, body, form };
}

/** Bind one declarative endpoint definition to a concrete SDK client. */
function createTool(client: OrchidClient, definition: ToolDefinition): McpTool {
  const schema = inputSchemaOf(definition.params);
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const options: RequestOptions = {};
      try {
        const spec = buildSpec(
          definition.method,
          definition.path,
          definition.params,
          parsed.data as Record<string, unknown>
        );
        return textResult(await client.request<unknown>(spec, options));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((definition) => createTool(client, definition));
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
