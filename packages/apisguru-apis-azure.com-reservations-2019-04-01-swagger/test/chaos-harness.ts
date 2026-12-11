import type { FetchLike, ReservationOrderResponse, ReservationResponse } from "../src/client";

/** One request captured by {@link chaosFetch}. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Handler deciding the response of one request. */
export type Responder = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

/** Mock transport that records every call and delegates to a responder. */
export function chaosFetch(responder: Responder): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Text response helper. */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Response that never resolves until the request is aborted. */
export function hanging(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")), {
      once: true,
    });
  });
}

export const ORDER_ID = "276e7ae4-84d0-4da6-ab4b-d6b94f3557da";
export const RESERVATION_ID = "6ef59113-3482-40da-8d79-787f823e34bc";

export const ORDER: ReservationOrderResponse = {
  etag: 7,
  id: `/providers/microsoft.capacity/reservationOrders/${ORDER_ID}`,
  name: ORDER_ID,
  properties: {
    billingPlan: "Monthly",
    displayName: "chaos",
    originalQuantity: 2,
    provisioningState: "Succeeded",
    term: "P1Y",
  },
  type: "Microsoft.Capacity/reservationOrders",
};

export const RESERVATION: ReservationResponse = {
  etag: 3,
  id: `/providers/microsoft.capacity/reservationOrders/${ORDER_ID}/reservations/${RESERVATION_ID}`,
  location: "eastus",
  name: `${ORDER_ID}/${RESERVATION_ID}`,
  properties: { appliedScopeType: "Single", quantity: 1, reservedResourceType: "VirtualMachines" },
  sku: { name: "Standard_D1" },
  type: "Microsoft.Capacity/reservationOrders/reservations",
};
