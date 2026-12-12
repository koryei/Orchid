import { obj } from "./strict-object";
import { safeTextField } from "./safe-field";
import { saleDate } from "./sale-date";
import {
  boolOpt,
  carFilters,
  country,
  dealerFilters,
  historyFilters,
  intOpt,
  listingFilters,
  mediaFilters,
  pid,
  strOpt,
  vin,
} from "./mcp-fields";
import type { ToolRow } from "./tool-row";

/** Operations 1-24 of the Marketcheck Cars API. */
export const TOOL_ROWS_1: readonly ToolRow[] = [
  {
    id: "getDealerInventoryActive",
    name: "get_dealer_inventory_active",
    description: "Get dealers active inventory listings matching search and filter criteria.",
    schema: obj(carFilters),
    execute: (client, input) => client.getDealerInventoryActive({ ...input }),
  },
  {
    id: "getRecallHistory",
    name: "get_recall_history",
    description: "Get recall information for a VIN, optionally paged.",
    schema: obj({ vin, page: intOpt }),
    execute: (client, input) => client.getRecallHistory(input["vin"], { page: input["page"] }),
  },
  {
    id: "getClientFilters",
    name: "get_client_filters",
    description: "Get the client filters configured for a country as CSV.",
    schema: obj({ country }),
    execute: (client, input) => client.getClientFilters(input["country"]),
  },
  {
    id: "setClientFilters",
    name: "set_client_filters",
    description: "Set client filters for a country from a CSV payload.",
    schema: obj({ country, csvfile: safeTextField }),
    execute: (client, input) => client.setClientFilters(input["country"], input["csvfile"]),
  },
  {
    id: "crmCheck",
    name: "crm_check",
    description: "Check whether a VIN had a listing after a stipulated sale date (YYYYMMDD).",
    schema: obj({ vin, sale_date: saleDate }),
    execute: (client, input) => client.crmCheck(input["vin"], input["sale_date"]),
  },
  {
    id: "getUkDealer",
    name: "get_uk_dealer",
    description: "Get a UK dealer's information by id.",
    schema: obj({ id: pid, provider: boolOpt }),
    execute: (client, input) => client.getUkDealer(input["id"], { provider: input["provider"] }),
  },
  {
    id: "getDealer",
    name: "get_dealer",
    description: "Get a car dealer's information by id.",
    schema: obj({ id: pid, provider: boolOpt }),
    execute: (client, input) => client.getDealer(input["id"], { provider: input["provider"] }),
  },
  {
    id: "getHeavyEquipmentDealer",
    name: "get_heavy_equipment_dealer",
    description: "Get a heavy equipment dealer's information by id.",
    schema: obj({ id: pid, provider: boolOpt }),
    execute: (client, input) => client.getHeavyEquipmentDealer(input["id"], { provider: input["provider"] }),
  },
  {
    id: "getMotorcycleDealer",
    name: "get_motorcycle_dealer",
    description: "Get a motorcycle dealer's information by id.",
    schema: obj({ id: pid, provider: boolOpt }),
    execute: (client, input) => client.getMotorcycleDealer(input["id"], { provider: input["provider"] }),
  },
  {
    id: "getRvDealer",
    name: "get_rv_dealer",
    description: "Get an RV dealer's information by id.",
    schema: obj({ id: pid, provider: boolOpt }),
    execute: (client, input) => client.getRvDealer(input["id"], { provider: input["provider"] }),
  },
  {
    id: "dealerSearch",
    name: "dealer_search",
    description: "Find car dealers around a point, zip, city or state.",
    schema: obj(dealerFilters),
    execute: (client, input) => client.dealerSearch({ ...input }),
  },
  {
    id: "dealerSearchUk",
    name: "dealer_search_uk",
    description: "Find UK car dealers around a point, postal code, county or city.",
    schema: obj({ ...dealerFilters, county: strOpt, postal_code: strOpt }),
    execute: (client, input) => client.dealerSearchUk({ ...input }),
  },
  {
    id: "dealerSearchHeavyEquipment",
    name: "dealer_search_heavy_equipment",
    description: "Find heavy equipment dealers around a location.",
    schema: obj(dealerFilters),
    execute: (client, input) => client.dealerSearchHeavyEquipment({ ...input }),
  },
  {
    id: "dealerSearchMotorcycle",
    name: "dealer_search_motorcycle",
    description: "Find motorcycle dealers around a location.",
    schema: obj(dealerFilters),
    execute: (client, input) => client.dealerSearchMotorcycle({ ...input }),
  },
  {
    id: "dealerSearchRv",
    name: "dealer_search_rv",
    description: "Find RV dealers around a location.",
    schema: obj(dealerFilters),
    execute: (client, input) => client.dealerSearchRv({ ...input }),
  },
  {
    id: "decodeViaEPI",
    name: "decode_via_epi",
    description: "Decode a VIN to car specifications with the EPI decoder.",
    schema: obj({ vin }),
    execute: (client, input) => client.decodeViaEPI(input["vin"]),
  },
  {
    id: "decodeViaNeoVIN",
    name: "decode_via_neovin",
    description: "Decode a VIN to car specifications with the NeoVIN decoder.",
    schema: obj({ vin, include_generic: boolOpt, force_decode: boolOpt }),
    execute: (client, input) =>
      client.decodeViaNeoVIN(input["vin"], {
        include_generic: input["include_generic"],
        force_decode: input["force_decode"],
      }),
  },
  {
    id: "decode",
    name: "decode_car",
    description: "Decode a VIN to car specifications.",
    schema: obj({ vin }),
    execute: (client, input) => client.decode(input["vin"]),
  },
  {
    id: "getUkCarHistory",
    name: "get_uk_car_history",
    description: "Get online listing history for a UK car identified by VRM.",
    schema: obj({ vrm: safeTextField, ...historyFilters }),
    execute: (client, input) =>
      client.getUkCarHistory(input["vrm"], {
        page: input["page"],
        include_duplicates: input["include_duplicates"],
        sort_order: input["sort_order"],
      }),
  },
  {
    id: "getCarHistory",
    name: "get_car_history",
    description: "Get online listing history for a car identified by VIN.",
    schema: obj({ vin, fields: strOpt, ...historyFilters }),
    execute: (client, input) =>
      client.getCarHistory(input["vin"], {
        fields: input["fields"],
        page: input["page"],
        include_duplicates: input["include_duplicates"],
        sort_order: input["sort_order"],
      }),
  },
  {
    id: "getCachedImage",
    name: "get_cached_image",
    description: "Fetch the cached image of a listing.",
    schema: obj({ listingID: safeTextField, imageID: safeTextField }),
    execute: (client, input) => client.getCachedImage(input["listingID"], input["imageID"]),
  },
  {
    id: "getAuctionListing",
    name: "get_auction_listing",
    description: "Get an auction car listing by id.",
    schema: obj({ id: pid, ...listingFilters }),
    execute: (client, input) =>
      client.getAuctionListing(input["id"], {
        append_api_key: input["append_api_key"],
        include_relevant_links: input["include_relevant_links"],
      }),
  },
  {
    id: "getAuctionListingExtra",
    name: "get_auction_listing_extra",
    description: "Get options, features and seller comments for an auction listing.",
    schema: obj({ id: pid }),
    execute: (client, input) => client.getAuctionListingExtra(input["id"]),
  },
  {
    id: "getAuctionListingMedia",
    name: "get_auction_listing_media",
    description: "Get media for an auction car listing by id.",
    schema: obj({ id: pid, ...mediaFilters }),
    execute: (client, input) =>
      client.getAuctionListingMedia(input["id"], { append_api_key: input["append_api_key"] }),
  },
];
