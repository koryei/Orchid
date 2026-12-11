/**
 * Semantic MCP server for the VTEX Logistics API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are hardened against path traversal, prototype pollution, oversized
 * payloads and unbounded nesting before any handler runs.
 */
import { z } from "zod";
import type { LogisticsClient, RequestOptions } from "./client";
import { LogisticsClient as LogisticsClientImpl } from "./client";
import { assertBoundedPayload, assertSafePathSegment } from "./security";
import type {
  DockInput,
  InventoryUpdateInput,
  JsonObject,
  JsonValue,
  PickupPointInput,
  ReservationInput,
  SlaItemInput,
  SupplyLotInput,
  WarehouseInput,
} from "./types";

function isSafeId(value: string): boolean {
  try {
    assertSafePathSegment(value);
    return true;
  } catch {
    return false;
  }
}

const UNSAFE_ID = { message: "Unsafe identifier" };

const boundedJson: z.ZodType<JsonValue> = z
  .union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(z.unknown()),
    z.record(z.string(), z.unknown()),
  ])
  .superRefine((value, ctx) => {
    try {
      assertBoundedPayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe payload",
      });
    }
  }) as z.ZodType<JsonValue>;

/** Any bounded JSON value. */
const json = (): z.ZodType<JsonValue> => boundedJson;

/** A bounded JSON object payload. */
const jsonObject = (): z.ZodType<JsonObject> =>
  z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
    try {
      assertBoundedPayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe payload",
      });
    }
  }) as unknown as z.ZodType<JsonObject>;

/** A traversal-safe identifier used in a path segment. */
const id = z.string().min(1).max(512).refine(isSafeId, UNSAFE_ID);

/** A ZIP code, either `00000000` or `00000-000`. */
const zipCode = z.string().min(3).max(16).refine(isSafeId, UNSAFE_ID);

/** A free-form query string value. */
const queryString = z.string().max(512);

/** No arguments. */
export const emptyInputSchema = z.object({}).strict();

/** Path identifier of a dock. */
export const dockIdSchema = z.object({ dockId: id }).strict();

/** Path identifier of a warehouse. */
export const warehouseIdSchema = z.object({ warehouseId: id }).strict();

/** Path identifier of a polygon. */
export const polygonNameSchema = z.object({ polygonName: id }).strict();

/** Path identifier of a holiday. */
export const holidayIdSchema = z.object({ holidayId: id }).strict();

/** Path identifier of a pickup point. */
export const pickupPointIdSchema = z.object({ pickupPointId: id }).strict();

/** Path identifier of a reservation. */
export const reservationIdSchema = z.object({ reservationId: id }).strict();

/** Path identifier of a SKU. */
export const skuIdSchema = z.object({ skuId: id }).strict();

/** Path identifier of a shipping policy. */
export const shippingPolicyIdSchema = z.object({ id }).strict();

/** Path identifier of a carrier. */
export const carrierIdSchema = z.object({ carrierId: id }).strict();

/** Capacity range arguments. */
export const capacityRangeSchema = z
  .object({ capacityType: id, shippingPolicyId: id, rangeStart: queryString, rangeEnd: queryString })
  .strict();

/** Capacity window arguments. */
export const capacityWindowSchema = z
  .object({
    capacityType: id,
    shippingPolicyId: id,
    windowDay: id,
    windowStartTime: id,
    windowEndTime: id,
  })
  .strict();

/** Carrier identifier plus a JSON body. */
export const carrierBodySchema = z.object({ carrierId: id, body: json() }).strict();

/** Freight values update arguments. */
export const freightValuesUpdateSchema = z.object({ carrierId: id, body: z.array(jsonObject()) }).strict();

/** Freight values query arguments. */
export const freightValuesQuerySchema = z.object({ carrierId: id, cep: zipCode }).strict();

/** Paged listing arguments. */
export const pagedSchema = z.object({ page: queryString, perPage: queryString }).strict();

/** Polygon payload. */
export const polygonSchema = z
  .object({ name: z.string().min(1).max(512), geoShape: z.object({ coordinates: z.array(z.array(z.number())) }).strict() })
  .strict();

/** Holiday payload. */
export const holidaySchema = z
  .object({ name: z.string().min(1).max(512), startDate: z.string().min(1).max(64) })
  .strict();

/** Holiday identifier plus payload. */
export const holidayUpdateSchema = z.object({ holidayId: id, body: holidaySchema }).strict();

/** Dock payload. */
export const dockSchema = z
  .object({
    id: z.string().min(1).max(512),
    name: z.string().min(1).max(512),
    priority: z.number().int(),
    dockTimeFake: z.string().max(64),
    timeFakeOverhead: z.string().max(64),
    salesChannels: z.array(z.string().max(64)),
    salesChannel: z.string().max(64).nullable(),
    freightTableIds: z.array(z.string().max(64)),
    wmsEndPoint: z.string().max(2048),
    pickupStoreInfo: z.record(z.string(), z.unknown()),
    address: z.record(z.string(), z.unknown()),
  })
  .passthrough() as unknown as z.ZodType<DockInput>;

/** Dock create/update arguments. */
export const dockUpdateSchema = z.object({ body: dockSchema }).strict();

/** Pickup point paged search arguments. */
export const pickupPointSearchSchema = z
  .object({ page: queryString, pageSize: queryString, keyword: queryString })
  .strict();

/** Pickup point payload. */
export const pickupPointSchema = z
  .object({
    id: z.string().min(1).max(512),
    name: z.string().min(1).max(512),
    description: z.string().max(2048),
    instructions: z.string().max(2048),
    formatted_address: z.string().max(2048),
    address: z.record(z.string(), z.unknown()),
    isActive: z.boolean(),
    businessHours: z.array(
      z
        .object({ dayOfWeek: z.number().int(), openingTime: z.string().max(32), closingTime: z.string().max(32) })
        .strict(),
    ),
    tagsLabel: z.array(z.string().max(64)),
    pickupHolidays: z.array(z.string().max(64)).optional(),
    isThirdPartyPickup: z.boolean().optional(),
  })
  .passthrough() as unknown as z.ZodType<PickupPointInput>;

/** Pickup point identifier plus payload. */
export const pickupPointUpdateSchema = z.object({ pickupPointId: id, body: pickupPointSchema }).strict();

/** Warehouse payload. */
export const warehouseSchema = z
  .object({
    id: z.string().min(1).max(512),
    name: z.string().min(1).max(512),
    warehouseDocks: z.array(
      z
        .object({
          dockId: z.string().min(1).max(512),
          name: z.string().max(512).optional(),
          time: z.string().max(64).optional(),
          cost: z.union([z.number(), z.string().max(64)]).optional(),
          costToDisplay: z.string().max(64).optional(),
          translateDays: z.string().max(64).optional(),
        })
        .passthrough(),
    ),
  })
  .passthrough() as unknown as z.ZodType<WarehouseInput>;

/** Warehouse create/update arguments. */
export const warehouseUpdateSchema = z.object({ body: warehouseSchema }).strict();

/** Inventory dispatched arguments. */
export const dispatchedInventorySchema = z.object({ itemId: id, warehouseId: id }).strict();

/** Inventory per dock arguments. */
export const inventoryPerDockSchema = z.object({ skuId: id, dockId: id }).strict();

/** Inventory per dock and warehouse arguments. */
export const inventoryPerDockWarehouseSchema = z.object({ skuId: id, dockId: id, warehouseId: id }).strict();

/** Inventory per warehouse arguments. */
export const inventorySkuWarehouseSchema = z.object({ skuId: id, warehouseId: id }).strict();

/** Supply lot identifiers. */
export const supplyLotSchema = z.object({ skuId: id, warehouseId: id, supplyLotId: id }).strict();

/** Supply lot payload arguments. */
export const saveSupplyLotSchema = z
  .object({
    skuId: id,
    warehouseId: id,
    supplyLotId: id,
    body: z
      .object({
        quantity: z.number().finite(),
        dateOfSupplyUtc: z.string().min(1).max(64),
        keepSellingAfterExpiration: z.boolean(),
      })
      .strict() as unknown as z.ZodType<SupplyLotInput>,
  })
  .strict();

/** Reservation payload. */
export const reservationSchema = z
  .object({
    salesChannel: z.string().min(1).max(64),
    lockId: z.string().max(512).nullable().optional(),
    autorizationExpirationTTL: z.string().min(1).max(64),
    deliveryItemOptions: z.array(jsonObject()),
  })
  .strict() as unknown as z.ZodType<ReservationInput>;

/** Reservation by warehouse and SKU arguments. */
export const reservationWarehouseSkuSchema = z.object({ warehouseId: id, skuId: id }).strict();

/** Inventory update payload. */
export const inventoryUpdateSchema = z
  .object({
    skuId: id,
    warehouseId: id,
    body: z
      .object({
        unlimitedQuantity: z.boolean(),
        quantity: z.number().finite().int(),
        dateUtcOnBalanceSystem: z.string().max(64).nullable().optional(),
      })
      .passthrough() as unknown as z.ZodType<InventoryUpdateInput>,
  })
  .strict();

/** Shipping policy payload. */
export const shippingPolicySchema = z
  .object({
    id: z.string().max(512).optional(),
    name: z.string().min(1).max(512).optional(),
    shippingMethod: z.string().max(512).optional(),
    isActive: z.boolean().optional(),
  })
  .passthrough();

/** Shipping policy identifier plus payload. */
export const shippingPolicyUpdateSchema = z.object({ id, body: shippingPolicySchema }).strict();

/** Shipping policy create arguments. */
export const shippingPolicyCreateSchema = z.object({ body: shippingPolicySchema }).strict();

/** SLA calculation payload. */
export const slaSchema = z
  .array(
    z
      .object({
        items: z.array(jsonObject()),
        location: z
          .object({
            zipCode: z.string().min(1).max(32),
            country: z.string().min(1).max(8),
            point: z.array(z.number().finite()).optional(),
          })
          .strict(),
        salesChannel: z.string().min(1).max(64),
      })
      .strict(),
  )
  .min(1)
  .max(256) as unknown as z.ZodType<SlaItemInput[]>;

/** SLA calculation arguments. */
export const slaInputSchema = z.object({ body: slaSchema }).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: LogisticsClient, args: unknown, options?: RequestOptions) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "get_capacity_time_frames",
    description: "Search capacity reservations of a shipping policy within a date range.",
    method: "GET",
    path: "/api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames",
    operationId: "getCapacityTimeFrames",
    inputSchema: capacityRangeSchema,
    handler: async (client, args) => {
      const input = capacityRangeSchema.parse(args);
      return client.getCapacityTimeFrames(input.capacityType, input.shippingPolicyId, {
        rangeStart: input.rangeStart,
        rangeEnd: input.rangeEnd,
      });
    },
  },
  {
    name: "get_capacity_window_usage",
    description: "Retrieve capacity usage of one scheduled delivery reservation window.",
    method: "GET",
    path: "/api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames/{windowDay}F{windowStartTime}T{windowEndTime}",
    operationId: "getCapacityWindowUsage",
    inputSchema: capacityWindowSchema,
    handler: async (client, args) => {
      const input = capacityWindowSchema.parse(args);
      return client.getCapacityWindowUsage(
        input.capacityType,
        input.shippingPolicyId,
        input.windowDay,
        input.windowStartTime,
        input.windowEndTime,
      );
    },
  },
  {
    name: "add_blocked_delivery_windows",
    description: "Add blocked delivery windows for a carrier's shipping policy.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/carriers/{carrierId}/adddayofweekblocked",
    operationId: "AddBlockedDeliveryWindows",
    inputSchema: carrierBodySchema,
    handler: async (client, args) => {
      const input = carrierBodySchema.parse(args);
      await client.addBlockedDeliveryWindows(input.carrierId, input.body);
      return { ok: true };
    },
  },
  {
    name: "get_blocked_delivery_windows",
    description: "List all blocked delivery windows of a carrier's shipping policy.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/carriers/{carrierId}/getdayofweekblocked",
    operationId: "RetrieveBlockedDeliveryWindows",
    inputSchema: carrierIdSchema,
    handler: async (client, args) => {
      const input = carrierIdSchema.parse(args);
      return client.getBlockedDeliveryWindows(input.carrierId);
    },
  },
  {
    name: "remove_blocked_delivery_windows",
    description: "Remove blocked delivery windows previously set on a carrier's shipping policy.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/carriers/{carrierId}/removedayofweekblocked",
    operationId: "RemoveBlockedDeliveryWindows",
    inputSchema: carrierBodySchema,
    handler: async (client, args) => {
      const input = carrierBodySchema.parse(args);
      await client.removeBlockedDeliveryWindows(input.carrierId, input.body);
      return { ok: true };
    },
  },
  {
    name: "list_docks",
    description: "List every dock configured in the account.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/docks",
    operationId: "AllDocks",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.listDocks(),
  },
  {
    name: "create_or_update_dock",
    description: "Create a new dock or update an existing one, identified by its id.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/docks",
    operationId: "Create/UpdateDock",
    inputSchema: dockUpdateSchema,
    handler: async (client, args) => {
      const input = dockUpdateSchema.parse(args);
      await client.createOrUpdateDock(input.body);
      return { ok: true };
    },
  },
  {
    name: "get_dock_by_id",
    description: "Retrieve a single dock's configuration by its dock ID.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/docks/{dockId}",
    operationId: "DockById",
    inputSchema: dockIdSchema,
    handler: async (client, args) => {
      const input = dockIdSchema.parse(args);
      return client.getDockById(input.dockId);
    },
  },
  {
    name: "delete_dock",
    description: "Delete a dock by its dock ID.",
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/docks/{dockId}",
    operationId: "Dock",
    inputSchema: dockIdSchema,
    handler: async (client, args) => {
      const input = dockIdSchema.parse(args);
      await client.deleteDock(input.dockId);
      return { deleted: true };
    },
  },
  {
    name: "activate_dock",
    description: "Activate a dock by its dock ID.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/docks/{dockId}/activation",
    operationId: "ActivateDock",
    inputSchema: dockIdSchema,
    handler: async (client, args) => {
      const input = dockIdSchema.parse(args);
      await client.activateDock(input.dockId);
      return { active: true };
    },
  },
  {
    name: "deactivate_dock",
    description: "Deactivate a dock by its dock ID.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/docks/{dockId}/deactivation",
    operationId: "DeactivateDock",
    inputSchema: dockIdSchema,
    handler: async (client, args) => {
      const input = dockIdSchema.parse(args);
      await client.deactivateDock(input.dockId);
      return { active: false };
    },
  },
  {
    name: "create_or_update_freight_values",
    description: "Create or update the freight value intervals of a carrier.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/freights/{carrierId}/values/update",
    operationId: "Create/UpdateFreightValues",
    inputSchema: freightValuesUpdateSchema,
    handler: async (client, args) => {
      const input = freightValuesUpdateSchema.parse(args);
      await client.createOrUpdateFreightValues(input.carrierId, input.body);
      return { ok: true };
    },
  },
  {
    name: "get_freight_values",
    description: "List the freight values of a carrier filtered by postal code.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/freights/{carrierId}/{cep}/values",
    operationId: "FreightValues",
    inputSchema: freightValuesQuerySchema,
    handler: async (client, args) => {
      const input = freightValuesQuerySchema.parse(args);
      return client.getFreightValues(input.carrierId, input.cep);
    },
  },
  {
    name: "list_paged_polygons",
    description: "List stored geoshape polygons in pages.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/geoshape",
    operationId: "PagedPolygons",
    inputSchema: pagedSchema,
    handler: async (client, args) => {
      const input = pagedSchema.parse(args);
      return client.listPagedPolygons({ page: input.page, perPage: input.perPage });
    },
  },
  {
    name: "create_or_update_polygon",
    description: "Create or update a polygon from a name and a geoshape coordinate ring.",
    method: "PUT",
    path: "/api/logistics/pvt/configuration/geoshape",
    operationId: "CreateUpdatePolygon",
    inputSchema: polygonSchema,
    handler: async (client, args) => {
      const input = polygonSchema.parse(args);
      await client.createOrUpdatePolygon(input);
      return { ok: true };
    },
  },
  {
    name: "get_polygon_by_id",
    description: "List a single polygon by its name.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/geoshape/{polygonName}",
    operationId: "PolygonbyId",
    inputSchema: polygonNameSchema,
    handler: async (client, args) => {
      const input = polygonNameSchema.parse(args);
      return client.getPolygonById(input.polygonName);
    },
  },
  {
    name: "delete_polygon",
    description: "Delete a polygon by its name.",
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/geoshape/{polygonName}",
    operationId: "DeletePolygon",
    inputSchema: polygonNameSchema,
    handler: async (client, args) => {
      const input = polygonNameSchema.parse(args);
      await client.deletePolygon(input.polygonName);
      return { deleted: true };
    },
  },
  {
    name: "list_holidays",
    description: "List every holiday configured in the account.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/holidays",
    operationId: "AllHolidays",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.listHolidays(),
  },
  {
    name: "get_holiday_by_id",
    description: "List a single holiday by its holiday ID.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/holidays/{holidayId}",
    operationId: "HolidayById",
    inputSchema: holidayIdSchema,
    handler: async (client, args) => {
      const input = holidayIdSchema.parse(args);
      return client.getHolidayById(input.holidayId);
    },
  },
  {
    name: "create_or_update_holiday",
    description: "Create or update a holiday identified by its holiday ID.",
    method: "PUT",
    path: "/api/logistics/pvt/configuration/holidays/{holidayId}",
    operationId: "Create/UpdateHoliday",
    inputSchema: holidayUpdateSchema,
    handler: async (client, args) => {
      const input = holidayUpdateSchema.parse(args);
      await client.createOrUpdateHoliday(input.holidayId, input.body);
      return { ok: true };
    },
  },
  {
    name: "delete_holiday",
    description: "Delete a holiday by its holiday ID.",
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/holidays/{holidayId}",
    operationId: "Holiday",
    inputSchema: holidayIdSchema,
    handler: async (client, args) => {
      const input = holidayIdSchema.parse(args);
      await client.deleteHoliday(input.holidayId);
      return { deleted: true };
    },
  },
  {
    name: "list_all_pickup_points",
    description: "List every pickup point configured in the account.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/pickuppoints",
    operationId: "ListAllPickupPpoints",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.listPickupPoints(),
  },
  {
    name: "search_pickup_points",
    description: "List pickup points in pages, optionally filtered by keyword.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/pickuppoints/_search",
    operationId: "Getpaged",
    inputSchema: pickupPointSearchSchema,
    handler: async (client, args) => {
      const input = pickupPointSearchSchema.parse(args);
      return client.searchPickupPoints({ page: input.page, pageSize: input.pageSize, keyword: input.keyword });
    },
  },
  {
    name: "get_pickup_point_by_id",
    description: "List a single pickup point by its pickup point ID.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}",
    operationId: "GetById",
    inputSchema: pickupPointIdSchema,
    handler: async (client, args) => {
      const input = pickupPointIdSchema.parse(args);
      return client.getPickupPointById(input.pickupPointId);
    },
  },
  {
    name: "create_update_pickup_point",
    description: "Create or update a pickup point identified by its pickup point ID.",
    method: "PUT",
    path: "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}",
    operationId: "CreateUpdatePickupPoint",
    inputSchema: pickupPointUpdateSchema,
    handler: async (client, args) => {
      const input = pickupPointUpdateSchema.parse(args);
      return client.createOrUpdatePickupPoint(input.pickupPointId, input.body);
    },
  },
  {
    name: "delete_pickup_point",
    description: "Delete a pickup point by its pickup point ID.",
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}",
    operationId: "Delete",
    inputSchema: pickupPointIdSchema,
    handler: async (client, args) => {
      const input = pickupPointIdSchema.parse(args);
      await client.deletePickupPoint(input.pickupPointId);
      return { deleted: true };
    },
  },
  {
    name: "list_warehouses",
    description: "List every warehouse configured in the account.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/warehouses",
    operationId: "AllWarehouses",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.listWarehouses(),
  },
  {
    name: "create_or_update_warehouse",
    description: "Create or update a warehouse, including its linked docks.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/warehouses",
    operationId: "Create/UpdateWarehouse",
    inputSchema: warehouseUpdateSchema,
    handler: async (client, args) => {
      const input = warehouseUpdateSchema.parse(args);
      await client.createOrUpdateWarehouse(input.body);
      return { ok: true };
    },
  },
  {
    name: "get_warehouse_by_id",
    description: "Retrieve a single warehouse by its warehouse ID.",
    method: "GET",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}",
    operationId: "WarehouseById",
    inputSchema: warehouseIdSchema,
    handler: async (client, args) => {
      const input = warehouseIdSchema.parse(args);
      return client.getWarehouseById(input.warehouseId);
    },
  },
  {
    name: "delete_warehouse",
    description: "Remove a warehouse by its warehouse ID.",
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}",
    operationId: "RemoveWarehouse",
    inputSchema: warehouseIdSchema,
    handler: async (client, args) => {
      const input = warehouseIdSchema.parse(args);
      await client.deleteWarehouse(input.warehouseId);
      return { deleted: true };
    },
  },
  {
    name: "activate_warehouse",
    description: "Activate a warehouse by its warehouse ID.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}/activation",
    operationId: "ActivateWarehouse",
    inputSchema: warehouseIdSchema,
    handler: async (client, args) => {
      const input = warehouseIdSchema.parse(args);
      await client.activateWarehouse(input.warehouseId);
      return { active: true };
    },
  },
  {
    name: "deactivate_warehouse",
    description: "Deactivate a warehouse by its warehouse ID.",
    method: "POST",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}/deactivation",
    operationId: "DeactivateWarehouse",
    inputSchema: warehouseIdSchema,
    handler: async (client, args) => {
      const input = warehouseIdSchema.parse(args);
      await client.deactivateWarehouse(input.warehouseId);
      return { active: false };
    },
  },
  {
    name: "get_inventory_with_dispatched_reservations",
    description: "List inventory of an item in a warehouse including dispatched reservations.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{itemId}/warehouses/{warehouseId}/dispatched",
    operationId: "Getinventorywithdispatchedreservations",
    inputSchema: dispatchedInventorySchema,
    handler: async (client, args) => {
      const input = dispatchedInventorySchema.parse(args);
      return client.getDispatchedInventory(input.itemId, input.warehouseId);
    },
  },
  {
    name: "get_inventory_per_dock",
    description: "List inventory information of a SKU per dock.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/docks/{dockId}",
    operationId: "Inventoryperdock",
    inputSchema: inventoryPerDockSchema,
    handler: async (client, args) => {
      const input = inventoryPerDockSchema.parse(args);
      return client.getInventoryPerDock(input.skuId, input.dockId);
    },
  },
  {
    name: "get_inventory_per_dock_and_warehouse",
    description: "List inventory information of a SKU per dock and warehouse.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/docks/{dockId}/warehouses/{warehouseId}",
    operationId: "Inventoryperdockandwarehouse",
    inputSchema: inventoryPerDockWarehouseSchema,
    handler: async (client, args) => {
      const input = inventoryPerDockWarehouseSchema.parse(args);
      return client.getInventoryPerDockAndWarehouse(input.skuId, input.dockId, input.warehouseId);
    },
  },
  {
    name: "get_inventory_per_warehouse",
    description: "List inventory information of a SKU per warehouse.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}",
    operationId: "Inventoryperwarehouse",
    inputSchema: inventorySkuWarehouseSchema,
    handler: async (client, args) => {
      const input = inventorySkuWarehouseSchema.parse(args);
      return client.getInventoryPerWarehouse(input.skuId, input.warehouseId);
    },
  },
  {
    name: "get_supply_lots",
    description: "List the supply lots of a SKU in a warehouse.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots",
    operationId: "GetSupplyLots",
    inputSchema: inventorySkuWarehouseSchema,
    handler: async (client, args) => {
      const input = inventorySkuWarehouseSchema.parse(args);
      return client.getSupplyLots(input.skuId, input.warehouseId);
    },
  },
  {
    name: "save_supply_lot",
    description: "Create or replace a supply lot so future inventory can be sold before arrival.",
    method: "PUT",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots/{supplyLotId}",
    operationId: "SaveSupplyLot",
    inputSchema: saveSupplyLotSchema,
    handler: async (client, args) => {
      const input = saveSupplyLotSchema.parse(args);
      await client.saveSupplyLot(input.skuId, input.warehouseId, input.supplyLotId, input.body);
      return { ok: true };
    },
  },
  {
    name: "transfer_supply_lot",
    description: "Transfer a SKU from a supply lot into the currently available inventory.",
    method: "POST",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots/{supplyLotId}/transfer",
    operationId: "TransferSupplyLot",
    inputSchema: supplyLotSchema,
    handler: async (client, args) => {
      const input = supplyLotSchema.parse(args);
      await client.transferSupplyLot(input.skuId, input.warehouseId, input.supplyLotId);
      return { transferred: true };
    },
  },
  {
    name: "create_reservation",
    description: "Create a logistics reservation for the given delivery item options.",
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations",
    operationId: "CreateReservation",
    inputSchema: reservationSchema,
    handler: async (client, args) => {
      const input = reservationSchema.parse(args);
      return client.createReservation(input);
    },
  },
  {
    name: "get_reservation_by_id",
    description: "List a reservation's details by its reservation ID.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}",
    operationId: "ReservationById",
    inputSchema: reservationIdSchema,
    handler: async (client, args) => {
      const input = reservationIdSchema.parse(args);
      return client.getReservationById(input.reservationId);
    },
  },
  {
    name: "acknowledge_reservation",
    description: "Acknowledge a reservation made by its reservation ID.",
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}/acknowledge",
    operationId: "AcknowledgmentReservation",
    inputSchema: reservationIdSchema,
    handler: async (client, args) => {
      const input = reservationIdSchema.parse(args);
      await client.acknowledgeReservation(input.reservationId);
      return { acknowledged: true };
    },
  },
  {
    name: "cancel_reservation",
    description: "Cancel a reservation by its reservation ID.",
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}/cancel",
    operationId: "CancelReservation",
    inputSchema: reservationIdSchema,
    handler: async (client, args) => {
      const input = reservationIdSchema.parse(args);
      await client.cancelReservation(input.reservationId);
      return { canceled: true };
    },
  },
  {
    name: "confirm_reservation",
    description: "Confirm a reservation by its reservation ID.",
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}/confirm",
    operationId: "ConfirmReservation",
    inputSchema: reservationIdSchema,
    handler: async (client, args) => {
      const input = reservationIdSchema.parse(args);
      await client.confirmReservation(input.reservationId);
      return { confirmed: true };
    },
  },
  {
    name: "get_reservation_by_warehouse_and_sku",
    description: "List reservations of the account filtered by warehouse ID and SKU ID.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/reservations/{warehouseId}/{skuId}",
    operationId: "ReservationbyWarehouseandSku",
    inputSchema: reservationWarehouseSkuSchema,
    handler: async (client, args) => {
      const input = reservationWarehouseSkuSchema.parse(args);
      return client.getReservationByWarehouseAndSku(input.warehouseId, input.skuId);
    },
  },
  {
    name: "get_inventory_by_sku",
    description: "List the inventory balance of a SKU across every warehouse.",
    method: "GET",
    path: "/api/logistics/pvt/inventory/skus/{skuId}",
    operationId: "InventoryBySku",
    inputSchema: skuIdSchema,
    handler: async (client, args) => {
      const input = skuIdSchema.parse(args);
      return client.getInventoryBySku(input.skuId);
    },
  },
  {
    name: "update_inventory_by_sku_and_warehouse",
    description: "Update the inventory quantity of a SKU in a warehouse.",
    method: "PUT",
    path: "/api/logistics/pvt/inventory/skus/{skuId}/warehouses/{warehouseId}",
    operationId: "UpdateInventoryBySkuandWarehouse",
    inputSchema: inventoryUpdateSchema,
    handler: async (client, args) => {
      const input = inventoryUpdateSchema.parse(args);
      await client.updateInventoryBySkuAndWarehouse(input.skuId, input.warehouseId, input.body);
      return { ok: true };
    },
  },
  {
    name: "list_shipping_policies",
    description: "List the shipping policies of the account in pages.",
    method: "GET",
    path: "/api/logistics/pvt/shipping-policies",
    operationId: "listShippingPolicies",
    inputSchema: pagedSchema,
    handler: async (client, args) => {
      const input = pagedSchema.parse(args);
      return client.listShippingPolicies({ page: input.page, perPage: input.perPage });
    },
  },
  {
    name: "create_shipping_policy",
    description: "Create a new shipping policy for a carrier.",
    method: "POST",
    path: "/api/logistics/pvt/shipping-policies",
    operationId: "createShippingPolicy",
    inputSchema: shippingPolicyCreateSchema,
    handler: async (client, args) => {
      const input = shippingPolicyCreateSchema.parse(args);
      await client.createShippingPolicy(input.body);
      return { ok: true };
    },
  },
  {
    name: "get_shipping_policy_by_id",
    description: "Retrieve a shipping policy by its ID.",
    method: "GET",
    path: "/api/logistics/pvt/shipping-policies/{id}",
    operationId: "getShippingPolicyById",
    inputSchema: shippingPolicyIdSchema,
    handler: async (client, args) => {
      const input = shippingPolicyIdSchema.parse(args);
      return client.getShippingPolicyById(input.id);
    },
  },
  {
    name: "update_shipping_policy",
    description: "Update an existing shipping policy identified by its ID.",
    method: "PUT",
    path: "/api/logistics/pvt/shipping-policies/{id}",
    operationId: "updateShippingPolicy",
    inputSchema: shippingPolicyUpdateSchema,
    handler: async (client, args) => {
      const input = shippingPolicyUpdateSchema.parse(args);
      await client.updateShippingPolicy(input.id, input.body);
      return { ok: true };
    },
  },
  {
    name: "delete_shipping_policy",
    description: "Delete a shipping policy by its ID.",
    method: "DELETE",
    path: "/api/logistics/pvt/shipping-policies/{id}",
    operationId: "deleteShippingPolicy",
    inputSchema: shippingPolicyIdSchema,
    handler: async (client, args) => {
      const input = shippingPolicyIdSchema.parse(args);
      await client.deleteShippingPolicy(input.id);
      return { deleted: true };
    },
  },
  {
    name: "calculate_sla",
    description: "Calculate the SLA options for a cart of items and a delivery location.",
    method: "POST",
    path: "/api/logistics/pvt/shipping/calculate",
    operationId: "CalculateSLA",
    inputSchema: slaInputSchema,
    handler: async (client, args) => {
      const input = slaInputSchema.parse(args);
      return client.calculateSla(input.body);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: LogisticsClient,
  name: string,
  args: unknown,
  options?: RequestOptions,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args, options);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: LogisticsClient = new LogisticsClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
