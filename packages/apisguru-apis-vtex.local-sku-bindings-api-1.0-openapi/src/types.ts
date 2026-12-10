/**
 * TypeScript types mirroring the VTEX SKU Bindings API OpenAPI schemas.
 */

/** A single SKU binding as returned by `GET /catalog/pvt/skusellers/{skuId}`. */
export interface SkuBinding {
  Id?: number;
  IsActive?: boolean;
  LastUpdateDate?: string;
  SalesPolicy?: number;
  SellerId?: string;
  SellerSkuId?: string;
  StockKeepingUnitId?: number;
}

/** Administrative view of an SKU binding. */
export interface SkuBindingAdmin {
  IsActive?: boolean;
  IsPersisted?: boolean;
  IsRemoved?: boolean;
  RequestedUpdateDate?: string | null;
  SellerId?: string;
  SellerStockKeepingUnitId?: string;
  SkuSellerId?: number;
  StockKeepingUnitId?: number;
  UpdateDate?: string;
}

/** Detailed view of a seller's SKU binding. */
export interface SkuSeller {
  IsActive: boolean;
  IsPersisted: boolean;
  IsRemoved: boolean;
  RequestedUpdateDate: string | null;
  SellerId: string;
  SellerStockKeepingUnitId: string;
  SkuSellerId: number;
  StockKeepingUnitId: number;
  UpdateDate: string;
}

/** A seller's SKU binding as listed by seller ID. */
export interface SkuBindingBySeller {
  FreightCommissionPercentage?: number | null;
  IsActive?: boolean;
  ProductCommissionPercentage?: number | null;
  SellerId?: string;
  SellerStockKeepingUnitId?: string;
  StockKeepingUnitId?: number;
}

/** Request body for `POST /sku-binding/pvt/skuseller/insertion`. */
export interface InsertSkuBindingRequest {
  IsActive: boolean;
  SellerId: string;
  SellerStockKeepingUnitId: string;
  StockKeepingUnitId: number;
}

/** Request body for `PUT /sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}`. */
export interface BindToAnotherSkuRequest {
  StockKeepingUnitId: number;
}

/** Filters accepted by `GET /sku-binding/pvt/skuseller/admin`. */
export interface AdminFilters {
  sellerId?: string;
  skuId?: string;
  sellerSkuId?: string;
  isActive?: boolean;
  size?: string;
}

/** Paging parameters accepted by `GET /sku-binding/pvt/skuseller/paged/sellerid/{sellerId}`. */
export interface PagedBySellerIdParams {
  page: string;
  size: string;
}
