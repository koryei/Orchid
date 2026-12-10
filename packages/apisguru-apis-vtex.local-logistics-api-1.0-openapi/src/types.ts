/**
 * Data types of the VTEX Logistics API.
 *
 * Nested payloads keep an index signature so additional fields returned by the
 * API are preserved without weakening the documented ones.
 */

/** Arbitrary JSON object. */
export type JsonObject = Record<string, unknown>;

/** Arbitrary JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Pickup store information attached to a dock. */
export interface PickupStoreInfo {
  isPickupStore?: boolean;
  storeId?: string | null;
  friendlyName?: string | null;
  address?: unknown;
  additionalInfo?: string | null;
  dockId?: string | null;
}

/** Address of a dock. */
export interface DockAddress {
  postalCode?: string;
  city?: string;
  state?: string;
  neighborhood?: string;
  street?: string;
  number?: string;
  complement?: string;
  coordinates?: number[][];
  country?: { acronym?: string; name?: string };
}

/** A loading dock. */
export interface Dock {
  id: string;
  name: string;
  priority?: number;
  dockTimeFake?: string;
  timeFakeOverhead?: string;
  salesChannels?: string[];
  salesChannel?: string | null;
  freightTableIds?: string[];
  wmsEndPoint?: string;
  pickupStoreInfo?: PickupStoreInfo;
  address?: DockAddress;
  [key: string]: unknown;
}

/** Dock information linked to a warehouse. */
export interface WarehouseDock {
  dockId: string;
  name?: string;
  time?: string;
  cost?: number | string;
  costToDisplay?: string;
  translateDays?: string;
}

/** A warehouse. */
export interface Warehouse {
  id: string;
  name: string;
  isActive?: boolean;
  priority?: number;
  pickupPointIds?: unknown[];
  warehouseDocks?: WarehouseDock[];
  [key: string]: unknown;
}

/** Opening hours of a pickup point. */
export interface BusinessHour {
  dayOfWeek: number;
  openingTime: string;
  closingTime: string;
}

/** Address of a pickup point. */
export interface PickupPointAddress {
  postalCode?: string;
  city?: string;
  state?: string;
  neighborhood?: string;
  street?: string;
  number?: string;
  complement?: string;
  reference?: string | null;
  location?: { latitude?: number; longitude?: number };
  country?: { acronym?: string; name?: string };
}

/** A pickup point. */
export interface PickupPoint {
  id: string;
  name: string;
  description?: string;
  instructions?: string;
  formatted_address?: string;
  address?: PickupPointAddress;
  isActive?: boolean;
  isThirdPartyPickup?: boolean;
  warehouseId?: string | null;
  businessHours?: BusinessHour[];
  tagsLabel?: string[];
  pickupHolidays?: string[];
  [key: string]: unknown;
}

/** A holiday configured for the account. */
export interface Holiday {
  id?: string;
  name: string;
  startDate: string;
  [key: string]: unknown;
}

/** A geoshape polygon. */
export interface Polygon {
  name: string;
  geoShape: { coordinates: number[][] };
  [key: string]: unknown;
}

/** Inventory balance of one warehouse for one SKU. */
export interface InventoryBalance {
  warehouseId: string;
  warehouseName?: string;
  totalQuantity: number;
  reservedQuantity: number;
  hasUnlimitedQuantity: boolean;
  [key: string]: unknown;
}

/** Inventory of a SKU across the account. */
export interface SkuInventory {
  skuId: string;
  balance: InventoryBalance[];
  [key: string]: unknown;
}

/** Inventory entry per warehouse, dock or dispatch view. */
export interface InventoryEntry {
  skuId?: string;
  warehouseId?: string;
  dockId?: string;
  quantity?: number;
  availableQuantity?: number;
  totalQuantity?: number;
  reservedQuantity?: number;
  totalReservedQuantity?: number;
  dispatchedReservationsQuantity?: number;
  isUnlimitedQuantity?: boolean;
  isUnlimited?: boolean;
  keepSellingAfterExpiration?: boolean;
  dateOfSupplyUtc?: string;
  deliveryChannels?: string[];
  salesChannel?: string[];
  supplyLotId?: string | null;
  timeToRefill?: string;
  transfer?: string;
  [key: string]: unknown;
}

/** A supply lot of a SKU in a warehouse. */
export interface SupplyLot {
  id?: string;
  quantity?: number;
  dateOfSupplyUtc?: string;
  keepSellingAfterExpiration?: boolean;
  [key: string]: unknown;
}

/** A freight value interval of a carrier. */
export interface FreightValue {
  zipCodeStart: string;
  zipCodeEnd: string;
  weightStart: number;
  weightEnd: number;
  absoluteMoneyCost: number | string;
  pricePercent: number | string;
  pricePercentByWeight: number | string;
  maxVolume: number;
  timeCost: string;
  country: string;
  operationType: number;
  polygon: string;
  minimumValueInsurance?: number;
  restrictedFreights?: string[];
  [key: string]: unknown;
}

/** Capacity reservation of a scheduled delivery window. */
export interface CapacityReservation {
  id?: string;
  resourceId?: string;
  startDate?: string;
  endDate?: string;
  resourceMaxCapacity?: number;
  ownMaxCapacity?: number;
  reservedValue?: number;
  reservations?: { id: string; value: number }[];
  log?: { what: string; when: string; who: string; why: string }[];
  [key: string]: unknown;
}

/** A logistics reservation. */
export interface Reservation {
  LastUpdateDateUtc?: string;
  SalesChannel?: string;
  LockId?: string;
  ReservationDateUtc?: string;
  MaximumConfirmationDateUtc?: string;
  Status?: number;
  SlaRequest?: JsonValue[];
  PickupPointItemOptions?: string | null;
  CanceledDateUtc?: string;
  AuthorizedDateUtc?: string;
  ConfirmedDateUtc?: string;
  Errors?: JsonValue[];
  IsSucess?: boolean;
  [key: string]: unknown;
}

/** SLA calculation result for one item. */
export interface SlaResult {
  itemId?: string;
  quantity?: number;
  availabilityQuantity?: number;
  salesChannel?: string;
  slaType?: string;
  slaTypeName?: string;
  freightTableName?: string;
  freightTableId?: string;
  listPrice?: number;
  transitTime?: string;
  dockTime?: string;
  timeToDockPlusDockTime?: string;
  aditionalTimeBlockedDays?: string;
  totalTime?: string;
  deliveryWindows?: { startDateUtc?: string; endDateUtc?: string; listPrice?: number }[];
  wareHouseId?: string;
  dockId?: string;
  location?: JsonObject;
  deliveryOnWeekends?: boolean;
  carrierSchedule?: JsonValue[];
  restrictedFreight?: string | null;
  coordinates?: string | null;
  pickupStoreInfo?: string | null;
  [key: string]: unknown;
}

/** A shipping policy (carrier) configuration. */
export interface ShippingPolicy {
  id?: string;
  name?: string;
  shippingMethod?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

/** Item entry of an SLA calculation request. */
export interface SlaItemInput {
  items: JsonValue[];
  location: { zipCode: string; country: string; point?: number[] };
  salesChannel: string;
}

/** Reservation creation payload. */
export interface ReservationInput {
  salesChannel: string;
  lockId?: string | null;
  autorizationExpirationTTL: string;
  deliveryItemOptions: JsonValue[];
}

/** Supply lot creation payload. */
export interface SupplyLotInput {
  quantity: number;
  dateOfSupplyUtc: string;
  keepSellingAfterExpiration: boolean;
}

/** Inventory update payload. */
export interface InventoryUpdateInput {
  unlimitedQuantity: boolean;
  quantity: number;
  dateUtcOnBalanceSystem?: string | null;
  [key: string]: unknown;
}

/** Holiday creation payload. */
export interface HolidayInput {
  name: string;
  startDate: string;
}

/** Polygon creation payload. */
export interface PolygonInput {
  name: string;
  geoShape: { coordinates: number[][] };
}

/** Pickup point creation payload. */
export interface PickupPointInput {
  id: string;
  name: string;
  description: string;
  instructions: string;
  formatted_address: string;
  address: PickupPointAddress;
  isActive: boolean;
  businessHours: BusinessHour[];
  tagsLabel: string[];
  [key: string]: unknown;
}

/** Warehouse creation payload. */
export interface WarehouseInput {
  id: string;
  name: string;
  warehouseDocks: WarehouseDock[];
  [key: string]: unknown;
}

/** Dock creation payload. */
export interface DockInput {
  id: string;
  name: string;
  priority: number;
  dockTimeFake: string;
  timeFakeOverhead: string;
  salesChannels: string[];
  salesChannel: string | null;
  freightTableIds: string[];
  wmsEndPoint: string;
  pickupStoreInfo: PickupStoreInfo;
  address: DockAddress;
  [key: string]: unknown;
}
