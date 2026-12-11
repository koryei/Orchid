/**
 * Domain models mirroring the `components.schemas` of the BrandLovers
 * Marketplace OpenAPI document. Pure type declarations: erased at runtime.
 */

export interface Address {
  address: string;
  number: string;
  complement: string;
  neighbourhood: string;
  city: string;
  state: string;
  countryId: string;
  zipCode: string;
  recipientName?: string;
  reference?: string;
}

export interface Phone {
  number: string;
  type: string;
}

export interface Customer {
  id: string;
  name: string;
  documentNumber: string;
  type: string;
  phones: Phone[];
  email?: string;
}

export interface CustomerReference {
  name?: string;
  phoneNumber?: string;
}

export interface Courier {
  name: string;
  taxID?: string;
}

export interface Dimensions {
  weight: number;
  length: number;
  width: number;
  height: number;
}

export interface ErrorInfo {
  type: string;
  message: string;
  skuSellerId?: string;
}

export interface Freight {
  defaultAmount: number;
  chargedAmount: number;
  transitTime: number;
  crossDockingTime: number;
  additionalInfo: string;
  ETA?: string;
  scheduledPeriod?: string;
  type?: string;
}

export interface GiftCard {
  from: string;
  to: string;
  message: string;
}

export interface GiftWrap {
  available: boolean;
  value: number;
  messageSupport?: boolean;
}

export interface Image {
  type: string;
  main: boolean;
  url: string;
}

export interface Invoice {
  number: string;
  serie: string;
  accessKey: string;
  cnpj?: string;
  issuedAt?: string;
  linkDanfe?: string;
  linkXml?: string;
}

export interface Metadata {
  key: string;
  value: string;
}

export interface Promotion {
  id: string;
  amount?: number;
  name?: string;
  type?: string;
}

export interface OrderItemReference {
  skuSellerId: string;
  quantity: number;
}

export interface OrderGiftWrap {
  available: boolean;
  value: number;
  giftCard?: GiftCard;
  messageSupport?: boolean;
}

export interface OrderItem {
  id: string;
  skuSellerId: string;
  name: string;
  freight: Freight;
  salePrice: number;
  sent: boolean;
  giftWrap?: OrderGiftWrap;
  promotions?: Promotion[];
}

export interface Seller {
  id?: string;
  name?: string;
}

export interface Shippment {
  items: OrderItemReference[];
  status: string;
  occurredAt: string;
  sellerShipmentId: string;
  invoice: Invoice;
  courier: Courier;
  cte?: string;
  description?: string;
  id?: string;
  number?: string;
  trackingUrl?: string;
}

export interface Order {
  orderId: string;
  orderMarketplaceId: string;
  createdAt: string;
  updatedAt: string;
  status: string;
  totalAmount: number;
  totalItemsAmount: number;
  totalShippingAmount: number;
  totalDiscountAmount: number;
  freight: Freight;
  customer: Customer;
  billingAddress: Address;
  items: OrderItem[];
  shippingAddress: Address;
  shipments: Shippment[];
  approvedAt?: string;
  seller?: Seller;
}

export interface OrderShippment {
  courier?: Courier;
  cte?: string;
  invoice?: Invoice;
  items?: OrderItemReference[];
  number?: string;
  occurredAt?: string;
  order?: string;
  sellerShipmentId?: string;
  status?: string;
  trackingUrl?: string;
}

export interface OrderShippmentStatus {
  errors?: ErrorInfo[];
  items?: OrderItemReference[];
  shipmentId?: string;
  status?: string;
  trackingUrl?: string;
}

export interface OrdersShipments {
  shipments?: OrderShippment[];
}

export interface GetOrders {
  orders: Order[];
  metadata: Metadata[];
}

export interface GetOrdersShipments {
  metadata?: Metadata[];
  shipments?: OrderShippmentStatus[];
}
export interface ProductAttribute {
  name: string;
  value: string;
}

export interface ProductPrice {
  default: number;
  offer: number;
}

export interface ProductReference {
  id: string;
  href: string;
}

export interface ProductSiteReference {
  url: string;
  skuSellerId: string;
}

export interface SellerItemStatus {
  active: boolean;
}

export interface ControlledStock {
  quantity: number;
  crossDockingTime?: number;
  reserved?: number;
}

export interface Stock {
  quantity: number;
  crossDockingTime?: number;
}

export interface SellerItem {
  skuSellerId: string;
  title: string;
  brand: string;
  status: SellerItemStatus[];
  prices: ProductPrice[];
  stocks: ControlledStock[];
  attributes: ProductAttribute[];
  product: ProductReference;
  images: Image[];
  dimensions: Dimensions;
  gtin?: string[];
  giftWrap?: GiftWrap;
  urls?: ProductSiteReference[];
}

export interface Product {
  skuSellerId: string;
  title: string;
  description: string;
  brand: string;
  price: ProductPrice;
  categories: string[];
  stock: number;
  images: string[];
  attributes: ProductAttribute[];
  dimensions?: Dimensions;
  giftWrap?: GiftWrap;
  gtin?: string[];
  productGroupId?: string;
  productId?: string;
  videos?: string[];
}

export interface ProductUpdate {
  skuSellerId: string;
  attributes?: ProductAttribute[];
  brand?: string;
  categories?: string[];
  description?: string;
  dimensions?: Dimensions;
  giftWrap?: GiftWrap;
  gtin?: string[];
  images?: string[];
  price?: ProductPrice;
  productGroupId?: string;
  productId?: string;
  stock?: number;
  title?: string;
  videos?: string[];
}

export interface GetProduct {
  skuSellerId: string;
  title: string;
  description: string;
  brand: string;
  price: ProductPrice;
  categories: string[];
  attributes: ProductAttribute[];
  stock: number;
  images: string[];
  status: string;
  dimensions?: Dimensions;
  errors?: ErrorInfo[];
  giftWrap?: GiftWrap;
  gtin?: string[];
  productGroupId?: string;
  videos?: string[];
}

export interface GetProductsResponse {
  metadata?: Metadata[];
  skus?: GetProduct[];
}

export interface GetSellerProductStatus {
  skuSellerId: string;
  status: string;
  price: ProductPrice;
  stock: number;
  errors?: ErrorInfo[];
}

export interface GetSellerProductsStatus {
  metadata?: Metadata[];
  skus?: GetSellerProductStatus[];
}

export interface GetProductsStatusSelling {
  sellerItems: SellerItem[];
  metadata: Metadata[];
}

export interface ProductStatusUpdate {
  skuSellerId: string;
  active: boolean;
}

export interface ProductStock {
  skuSellerId: string;
  stocks: Stock[];
}

export interface SellerItemPrices {
  skuSellerId: string;
  price: ProductPrice;
}

export interface TicketMessage {
  createdAt: string;
  id: string;
  body: string;
  visibility: string;
}

export interface NewTicketMessage {
  visibility: string;
  body: string;
}

export interface NewTicket {
  orderId: string;
  from: string;
  body: string;
  type: string;
  customer?: CustomerReference;
  description?: string;
  message?: NewTicketMessage;
}

export interface Ticket {
  closedAt?: string;
  createdAt?: string;
  customer?: CustomerReference;
  description?: string;
  metadata?: Metadata[];
  priority?: string;
  sla?: string;
  status?: string;
  subject?: string;
  ticketId?: string;
  type?: string;
  updatedAt?: string;
}

export interface TicketStatus {
  ticketStatus: string;
}

export interface GetTickets {
  metadata?: Metadata[];
  tickets?: Ticket[];
}

export interface GetTicketMessages {
  metadata: Metadata[];
  messages?: TicketMessage[];
}

export interface NewTrackingRefund {
  items: OrderItemReference[];
  info: string;
  courier?: Courier;
  cte?: string;
  number?: string;
  occurredAt?: string;
  sellerShipmentId?: string;
  tranckingUrl?: string;
}

export interface Newshipmentstatus {
  items: string[];
  occurredAt: string;
  sellerShipmentId: string;
  courier: Courier;
  invoice: Invoice;
  cte?: string;
  number?: string;
  trackingUrl?: string;
}

/** Pagination parameters shared by every list endpoint. */
export interface PageParams {
  offset?: number;
  limit?: number;
}

/** Shipment listing filters shared by the delivered/shipped endpoints. */
export interface ShipmentQuery extends PageParams {
  status?: string;
}

/** Product status filter accepted by `GET /orders/shipments/shipped`. */
export type ProductStatusFilter = "NEW" | "APPROVED" | "DECLINED" | "PENDING";

/** Ticket status filter accepted by `GET /tickets`. */
export type TicketStatusFilter = "OPEN" | "REOPENED" | "CLOSED";

/** Shipped shipment query with the enum status filter. */
export interface ShippedShipmentQuery extends PageParams {
  status?: ProductStatusFilter;
}

/** Ticket listing query. */
export interface TicketQuery extends PageParams {
  status?: TicketStatusFilter;
}
