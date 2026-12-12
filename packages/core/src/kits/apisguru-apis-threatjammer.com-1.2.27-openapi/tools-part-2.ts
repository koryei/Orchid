/**
 * Tool table, part 2: assessment, datacenter, dataset and denylist operations.
 */
import { z } from "zod";
import {
  ADDRESS,
  DENYLIST_ID,
  LIST_CONTENT_BODY,
  LIST_ORIGIN_BODY,
  LIST_UPDATE_BODY,
  MAX_ARRAY,
  MAX_TEXT,
  PAGE_PARAMS,
  PUBLIC_STATUS_BODY,
  RESOURCE_TYPE,
  flag,
  json,
  num,
  text,
} from "./mcp-params";
import { def } from "./tool-def";
import type { ToolDefinition } from "./tool-def";

/** A CSV upload parameter set shared by the `/csv` operations. */
const CSV_UPLOAD = (label: string): readonly { key: string; location: "form" | "query"; schema: z.ZodTypeAny }[] => [
  { key: "csv_file", location: "form", schema: z.instanceof(Blob).describe(label) },
  { key: "strict_parse", location: "query", schema: flag("Fail on malformed addresses").optional() },
];

/** Assessment, datacenter, dataset and denylist tool rows. */
export const PART_2: readonly ToolDefinition[] = [
  def("assess_ip_set", "POST", "/v1/assess/ip", "assess_ip_set_v1_assess_ip_post", "Risk assessment of a list of IP addresses.", [
    { key: "addresses", location: "body", schema: z.array(z.string().max(MAX_TEXT)).min(1).max(MAX_ARRAY).describe("IP addresses to assess") },
  ]),
  def("assess_ip_set_csv", "POST", "/v1/assess/ip/csv", "assess_ip_set_csv_v1_assess_ip_csv_post", "Risk assessment of IP addresses uploaded as CSV.", CSV_UPLOAD("CSV file with IP addresses")),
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
];
