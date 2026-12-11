/**
 * Route metadata of the VTEX Logistics MCP server: query parameter names,
 * request body refinements and tool descriptions, keyed by operationId.
 */
import { list, number, record, text } from "./scratch";

/** Query parameter names of an operation, in OpenAPI order. */
export const QUERIES: Readonly<Record<string, readonly string[]>> = {
  getCapacityTimeFrames: ["rangeStart", "rangeEnd"],
  PagedPolygons: ["page", "perPage"],
  Getpaged: ["page", "pageSize", "keyword"],
  listShippingPolicies: ["page", "perPage"],
};

function objectBody(value: unknown): string | undefined {
  return record(value) === undefined ? "Body must be a JSON object" : undefined;
}

function arrayBody(value: unknown): string | undefined {
  if (!Array.isArray(value)) return "Body must be a JSON array";
  return value.length === 0 ? "Body array must not be empty" : undefined;
}

/** Request body validators, keyed by operationId. */
export const REFINEMENTS: Readonly<Record<string, (body: unknown) => string | undefined>> = {
  "AddBlockedDeliveryWindows": objectBody,
  "RemoveBlockedDeliveryWindows": objectBody,
  "Create/UpdateDock": (body) => (text(body, "id") ? undefined : "Dock body requires an id"),
  "Create/UpdateFreightValues": arrayBody,
  "CreateUpdatePolygon": (body) => {
    if (record(body) === undefined) return "Body must be a JSON object";
    if (!text(body, "name")) return "Polygon requires a name";
    return Array.isArray(list(record(body)?.geoShape, "coordinates"))
      ? undefined
      : "Polygon requires geoShape.coordinates";
  },
  "Create/UpdateHoliday": (body) => (text(body, "startDate") ? undefined : "Holiday requires a startDate"),
  "CreateUpdatePickupPoint": (body) => (text(body, "id") ? undefined : "Pickup point requires an id"),
  "Create/UpdateWarehouse": (body) => (text(body, "id") ? undefined : "Warehouse requires an id"),
  SaveSupplyLot: (body) => (number(body, "quantity") ? undefined : "Supply lot requires a numeric quantity"),
  CreateReservation: (body) => (text(body, "salesChannel") ? undefined : "Reservation requires a salesChannel"),
  UpdateInventoryBySkuandWarehouse: (body) =>
    number(body, "quantity") ? undefined : "Inventory update requires a numeric quantity",
  createShippingPolicy: objectBody,
  updateShippingPolicy: objectBody,
  CalculateSLA: arrayBody,
};

/** Human-readable purpose of every operation. */
export const TOOL_DESCRIPTIONS: Readonly<Record<string, string>> = {
  getCapacityTimeFrames: "Search capacity reservations of a shipping policy within a date range.",
  getCapacityWindowUsage: "Retrieve capacity usage of one scheduled delivery reservation window.",
  AddBlockedDeliveryWindows: "Add blocked delivery windows for a carrier's shipping policy.",
  RetrieveBlockedDeliveryWindows: "List all blocked delivery windows of a carrier's shipping policy.",
  RemoveBlockedDeliveryWindows: "Remove blocked delivery windows previously set on a carrier's shipping policy.",
  AllDocks: "List every dock configured in the account.",
  "Create/UpdateDock": "Create a new dock or update an existing one, identified by its id.",
  DockById: "Retrieve a single dock's configuration by its dock ID.",
  Dock: "Delete a dock by its dock ID.",
  ActivateDock: "Activate a dock by its dock ID.",
  DeactivateDock: "Deactivate a dock by its dock ID.",
  "Create/UpdateFreightValues": "Create or update the freight value intervals of a carrier.",
  FreightValues: "List the freight values of a carrier filtered by postal code.",
  PagedPolygons: "List stored geoshape polygons in pages.",
  CreateUpdatePolygon: "Create or update a polygon from a name and a geoshape coordinate ring.",
  PolygonbyId: "List a single polygon by its name.",
  DeletePolygon: "Delete a polygon by its name.",
  AllHolidays: "List every holiday configured in the account.",
  HolidayById: "List a single holiday by its holiday ID.",
  "Create/UpdateHoliday": "Create or update a holiday identified by its holiday ID.",
  Holiday: "Delete a holiday by its holiday ID.",
  ListAllPickupPpoints: "List every pickup point configured in the account.",
  Getpaged: "List pickup points in pages, optionally filtered by keyword.",
  GetById: "List a single pickup point by its pickup point ID.",
  CreateUpdatePickupPoint: "Create or update a pickup point identified by its pickup point ID.",
  Delete: "Delete a pickup point by its pickup point ID.",
  AllWarehouses: "List every warehouse configured in the account.",
  "Create/UpdateWarehouse": "Create or update a warehouse, including its linked docks.",
  WarehouseById: "Retrieve a single warehouse by its warehouse ID.",
  RemoveWarehouse: "Remove a warehouse by its warehouse ID.",
  ActivateWarehouse: "Activate a warehouse by its warehouse ID.",
  DeactivateWarehouse: "Deactivate a warehouse by its warehouse ID.",
  Getinventorywithdispatchedreservations:
    "List inventory of an item in a warehouse including dispatched reservations.",
  Inventoryperdock: "List inventory information of a SKU per dock.",
  Inventoryperdockandwarehouse: "List inventory information of a SKU per dock and warehouse.",
  Inventoryperwarehouse: "List inventory information of a SKU per warehouse.",
  GetSupplyLots: "List the supply lots of a SKU in a warehouse.",
  SaveSupplyLot: "Create or replace a supply lot so future inventory can be sold before arrival.",
  TransferSupplyLot: "Transfer a SKU from a supply lot into the currently available inventory.",
  CreateReservation: "Create a logistics reservation for the given delivery item options.",
  ReservationById: "List a reservation's details by its reservation ID.",
  AcknowledgmentReservation: "Acknowledge a reservation made by its reservation ID.",
  CancelReservation: "Cancel a reservation by its reservation ID.",
  ConfirmReservation: "Confirm a reservation by its reservation ID.",
  ReservationbyWarehouseandSku: "List reservations of the account filtered by warehouse ID and SKU ID.",
  InventoryBySku: "List the inventory balance of a SKU across every warehouse.",
  UpdateInventoryBySkuandWarehouse: "Update the inventory quantity of a SKU in a warehouse.",
  listShippingPolicies: "List the shipping policies of the account in pages.",
  createShippingPolicy: "Create a new shipping policy for a carrier.",
  getShippingPolicyById: "Retrieve a shipping policy by its ID.",
  updateShippingPolicy: "Update an existing shipping policy identified by its ID.",
  deleteShippingPolicy: "Delete a shipping policy by its ID.",
  CalculateSLA: "Calculate the SLA options for a cart of items and a delivery location.",
};
