/**
 * Tool table, part 1: allowlist and ASN operations.
 */
import { z } from "zod";
import {
  ADDRESS,
  ALLOWLIST_ID,
  LIST_CONTENT_BODY,
  LIST_ORIGIN_BODY,
  LIST_UPDATE_BODY,
  PAGE_PARAMS,
  PUBLIC_STATUS_BODY,
  RESOURCE_TYPE,
  json,
  num,
  text,
} from "./mcp-params";
import { def } from "./tool-def";
import type { ToolDefinition } from "./tool-def";

/** Regional Internet Registry code. */
const REGISTRY_CODE = z
  .enum(["iana", "arin", "ripencc", "afrinic", "apnic", "lacnic"])
  .describe("Registry code");

/** Registry object status code. */
const STATUS_CODE = z.enum(["assigned", "reserved", "available", "allocated"]).describe("Status code");

/** Allowlist and ASN tool rows. */
export const PART_1: readonly ToolDefinition[] = [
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
    { key: "code", location: "path", schema: REGISTRY_CODE },
  ]),
  def("query_asn_statuses", "GET", "/v1/asn/status/all", "query_status_names_v1_asn_status_all_get", "List the registry object statuses."),
  def("query_asn_status", "GET", "/v1/asn/status/{code}", "query_status_by_the_name_v1_asn_status__code__get", "Get one registry object status by code.", [
    { key: "code", location: "path", schema: STATUS_CODE },
  ]),
  def("query_asn", "GET", "/v1/asn/{number}", "query_asn_v1_asn__number__get", "Get the details of an Autonomous System number.", [
    { key: "number", location: "path", schema: num("Autonomous System number") },
  ]),
  def("query_asn_prefixes", "GET", "/v1/asn/{number}/prefixes", "query_asn_prefixes_list_v1_asn__number__prefixes_get", "List the IPv4 and IPv6 prefixes of an ASN.", [
    { key: "number", location: "path", schema: num("Autonomous System number") },
  ]),
];
