/**
 * Request/response shapes for the write endpoints of the Visma.net Sales Orders API.
 */

/** Payload accepted for a sales order line on creation. */
export interface NewSalesOrderLine {
  readonly inventoryId: string;
  readonly quantity: number;
  readonly unitPrice?: number | null;
  readonly unitCost?: number | null;
  readonly description?: string | null;
  readonly warehouseId?: string | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly taxCategoryId?: string | null;
  readonly note?: string | null;
}

/** Payload accepted by `POST /api/v3/SalesOrders`. */
export interface NewSalesOrderCommand {
  readonly type: string;
  readonly customer: {
    readonly id?: string | null;
    readonly gln?: string | null;
    readonly locationId?: string | null;
    readonly contactId?: number | null;
    readonly order?: string | null;
    readonly refNo?: string | null;
    readonly termsId?: string | null;
  };
  readonly orderId?: string | null;
  readonly status?: string | null;
  readonly description?: string | null;
  readonly note?: string | null;
  readonly date?: string | null;
  readonly requestOn?: string | null;
  readonly cancelBy?: string | null;
  readonly currencyId?: string | null;
  readonly salesPersonId?: string | null;
  readonly projectId?: string | null;
  readonly branchId?: string | null;
  readonly ownerId?: string | null;
  readonly taxZoneId?: string | null;
  readonly orderLines?: readonly NewSalesOrderLine[];
}

/** Payload accepted by `PATCH /api/v3/SalesOrders/{type}/{orderId}`. */
export interface PatchSalesOrderCommand {
  readonly status?: string | null;
  readonly description?: string | null;
  readonly note?: string | null;
  readonly date?: string | null;
  readonly requestOn?: string | null;
  readonly cancelBy?: string | null;
  readonly currencyId?: string | null;
  readonly salesPersonId?: string | null;
  readonly projectId?: string | null;
  readonly branchId?: string | null;
  readonly taxZoneId?: string | null;
  readonly customer?: { readonly id?: string | null; readonly locationId?: string | null } | null;
}

/** A line to patch. */
export interface PatchSalesOrderLine {
  readonly lineId: number;
  readonly quantity?: number | null;
  readonly unitPrice?: number | null;
  readonly unitCost?: number | null;
  readonly description?: string | null;
  readonly warehouseId?: string | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly note?: string | null;
}

/** Payload accepted by `PATCH /api/v3/SalesOrders/{type}/{orderId}/lines`. */
export interface PatchSalesOrderLinesCommand {
  readonly lines?: readonly PatchSalesOrderLine[];
}

/** Payload accepted by `POST /api/v3/SalesOrders/{type}/{orderId}/lines`. */
export interface AddSalesOrderLinesCommand {
  readonly lines?: readonly NewSalesOrderLine[];
}
