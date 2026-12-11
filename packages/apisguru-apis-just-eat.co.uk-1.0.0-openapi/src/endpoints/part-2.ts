import type { EndpointRow } from "../types";

/** Endpoint table, part 2: checkout, consumers, delivery fees and delivery pools. */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  ["GET", "/checkout/{tenant}/{checkoutId}"],
  ["PATCH", "/checkout/{tenant}/{checkoutId}"],
  ["GET", "/checkout/{tenant}/{checkoutId}/fulfilment/availabletimes"],
  ["GET", "/consumers/{tenant}"],
  ["POST", "/consumers/{tenant}"],
  ["GET", "/consumers/{tenant}/me/communication-preferences"],
  ["GET", "/consumers/{tenant}/me/communication-preferences/{type}"],
  ["PUT", "/consumers/{tenant}/me/communication-preferences/{type}"],
  ["DELETE", "/consumers/{tenant}/me/communication-preferences/{type}/subscribedChannels/{channel}"],
  ["POST", "/consumers/{tenant}/me/communication-preferences/{type}/subscribedChannels/{channel}"],
  ["GET", "/delivery-fees/{tenant}"],
  ["GET", "/delivery/estimate"],
  ["GET", "/delivery/pools"],
  ["POST", "/delivery/pools"],
  ["DELETE", "/delivery/pools/{deliveryPoolId}"],
  ["GET", "/delivery/pools/{deliveryPoolId}"],
  ["PATCH", "/delivery/pools/{deliveryPoolId}"],
  ["PUT", "/delivery/pools/{deliveryPoolId}"],
  ["GET", "/delivery/pools/{deliveryPoolId}/availability/relative"],
  ["PUT", "/delivery/pools/{deliveryPoolId}/availability/relative"],
  ["PUT", "/delivery/pools/{deliveryPoolId}/hours"],
  ["DELETE", "/delivery/pools/{deliveryPoolId}/restaurants"],
  ["PUT", "/delivery/pools/{deliveryPoolId}/restaurants"],
];
