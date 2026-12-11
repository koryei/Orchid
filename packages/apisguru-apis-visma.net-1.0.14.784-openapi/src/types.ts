/**
 * Public TypeScript types for the Visma.net ERP Sales Orders SDK.
 *
 * Kept in a separate module so `client.ts` stays small and the runtime code
 * remains easy to audit for hostile input handling.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are repeated parameters). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** A paged envelope returned by the list endpoints. */
export interface PagedResult<T> {
  readonly value?: readonly T[] | null;
  readonly totalCount?: number | null;
  readonly nextPage?: string | null;
}

/** A customer summary returned by `GET /api/v3/Customers`. */
export interface Customer {
  readonly id?: string | null;
  readonly name?: string | null;
  readonly internalId?: number;
  readonly status?: string | null;
  readonly country?: string | null;
  readonly currencyId?: string | null;
  readonly customerClassId?: string | null;
  readonly postalCode?: string | null;
  readonly addressLine1?: string | null;
  readonly addressLine2?: string | null;
  readonly salutation?: string | null;
  readonly defaultLocation?: CustomerLocation | null;
}

/** A customer location returned by `GET /api/v3/Customers/{customerId}/locations`. */
export interface CustomerLocation {
  readonly id?: string | null;
  readonly name?: string | null;
  readonly internalId?: number;
  readonly gln?: string | null;
  readonly countryId?: string | null;
  readonly corporateId?: string | null;
  readonly taxRegistrationId?: string | null;
  readonly warehouseId?: string | null;
}

/** Warehouse availability for an inventory item. */
export interface WarehouseAvailability {
  readonly warehouseId?: string | null;
  readonly description?: string | null;
  readonly internalWarehouseId?: number;
  readonly quantityOnHand?: number;
  readonly quantityAvailable?: number;
  readonly quantityAvailableForShipment?: number;
  readonly quantityNotAvailable?: number;
  readonly quantityPurchaseOrders?: number;
  readonly estimatedUnitCost?: number | null;
  readonly estimatedTotalCost?: number | null;
  readonly lastModified?: string;
}

/** Inventory summary for a specific inventory item. */
export interface InventoryItemAvailability {
  readonly internalId?: number;
  readonly inventoryId?: string | null;
  readonly description?: string | null;
  readonly baseUnit?: string | null;
  readonly attributes?: Record<string, string> | null;
  readonly availability?: readonly WarehouseAvailability[] | null;
}

/** A sales order list row. */
export interface SalesOrderList {
  readonly orderId?: string | null;
  readonly type?: string | null;
  readonly status?: string | null;
  readonly customerId?: string | null;
  readonly customerName?: string | null;
  readonly customerOrder?: string | null;
  readonly customerRefNo?: string | null;
  readonly currency?: string | null;
  readonly date?: string;
  readonly lastModified?: string;
  readonly requestOn?: string;
  readonly shippingScheduledDate?: string;
  readonly description?: string | null;
  readonly location?: string | null;
  readonly orderQty?: number;
  readonly orderTotal?: number;
}

/** A sales order header. */
export interface SalesOrder {
  readonly orderId?: string | null;
  readonly type?: string | null;
  readonly date?: string;
  readonly lastModified?: string;
  readonly description?: string | null;
  readonly currencyId?: string | null;
  readonly note?: string | null;
  readonly orderQty?: number;
  readonly version?: string | null;
  readonly isRotRutDeductable?: boolean;
  readonly status?: { readonly description?: string | null; readonly hold?: boolean; readonly cancelled?: boolean };
  readonly totals?: Record<string, number | null>;
}

/** A sales order line. */
export interface SalesOrderLine {
  readonly lineId?: number;
  readonly inventoryAlternateId?: string | null;
  readonly description?: string | null;
  readonly quantity?: number | null;
  readonly openQuantity?: number | null;
  readonly unitPrice?: number | null;
  readonly unitCost?: number | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly lineType?: string | null;
  readonly warehouseId?: string | null;
  readonly taxCategoryId?: string | null;
}

/** A sales order commission entry. */
export interface SalesOrderCommission {
  readonly salesPersonId?: string | null;
  readonly percent?: number | null;
  readonly amount?: number | null;
  readonly commissionableAmount?: number | null;
}

/** A sales order discount entry. */
export interface SalesOrderDiscount {
  readonly discountId?: string | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly discountSequenceId?: string | null;
  readonly isManual?: boolean;
  readonly skipDiscount?: boolean;
}

/** A sales order shipment entry. */
export interface SalesOrderShipment {
  readonly id?: string | null;
  readonly date?: string;
  readonly type?: string | null;
  readonly invoiceId?: string | null;
  readonly invoiceType?: string | null;
  readonly quantity?: number;
  readonly weight?: number;
  readonly volume?: number;
}

/** A sales order tax entry. */
export interface SalesOrderTax {
  readonly taxId?: string | null;
  readonly taxType?: string | null;
  readonly taxRate?: number | null;
  readonly taxAmount?: number | null;
  readonly taxableAmount?: number | null;
  readonly exemptTax?: boolean;
  readonly includeInTaxable?: boolean;
  readonly isPendingTax?: boolean;
  readonly isReverseTax?: boolean;
  readonly isStatisticalTax?: boolean;
}

/** ROT/RUT distribution entry. */
export interface SalesOrderRotRutDistribution {
  readonly lineId?: number;
  readonly amount?: number | null;
  readonly extra?: boolean | null;
  readonly personalId?: string | null;
}

/** ROT/RUT information for a sales order. */
export interface SalesOrderRotRut {
  readonly type?: string | null;
  readonly organizationNumber?: string | null;
  readonly distributedAutomatically?: boolean;
  readonly appartment?: string | null;
  readonly estate?: string | null;
  readonly distribution?: readonly SalesOrderRotRutDistribution[] | null;
}
