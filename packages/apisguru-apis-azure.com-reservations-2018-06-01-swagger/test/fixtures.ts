import type {
  AppliedReservations,
  Catalog,
  OperationList,
  ReservationList,
  ReservationOrderList,
  ReservationOrderResponse,
  ReservationResponse,
} from "../src/client";

export const SUB_ID = "23bc208b-083f-4901-ae85-4f98c0c3b4b6";
export const ORDER_ID = "276e7ae4-84d0-4da6-ab4b-d6b94f3557da";
export const RESERVATION_ID = "6ef59113-3482-40da-8d79-787f823e34bc";
export const LOCATION = "eastus";
export const RESOURCE_TYPE = "VirtualMachines";

export const ORDER_PATH = `/providers/Microsoft.Capacity/reservationOrders/${ORDER_ID}`;
export const RESERVATION_PATH = `${ORDER_PATH}/reservations/${RESERVATION_ID}`;

export const RESERVATION: ReservationResponse = {
  etag: 2,
  id: RESERVATION_PATH,
  location: LOCATION,
  name: `${ORDER_ID}/${RESERVATION_ID}`,
  type: "Microsoft.Capacity/reservationOrders/reservations",
  sku: { name: "Standard_DS1_v2" },
  properties: {
    appliedScopeType: "Single",
    appliedScopes: [`/subscriptions/${SUB_ID}`],
    displayName: "cabri_test",
    effectiveDateTime: "2017-09-22T22:46:32.7632798Z",
    expiryDate: "2018-09-22",
    instanceFlexibility: "Off",
    lastUpdatedDateTime: "2017-09-22T22:46:32.7632798Z",
    provisioningState: "Succeeded",
    quantity: 3,
    reservedResourceType: "VirtualMachines",
    skuDescription: "D1 v2",
  },
};

export const ORDER: ReservationOrderResponse = {
  etag: 7,
  id: ORDER_PATH,
  name: ORDER_ID,
  type: "Microsoft.Capacity/reservationOrders",
  properties: {
    createdDateTime: "2017-08-29T21:22:56.8541664Z",
    displayName: "cabri",
    expiryDate: "2018-08-29",
    originalQuantity: 1,
    provisioningState: "Succeeded",
    requestDateTime: "2017-08-29T21:20:23.8134834Z",
    reservations: [{ id: RESERVATION_PATH }],
    term: "P1Y",
  },
};

export const ORDER_LIST: ReservationOrderList = { value: [ORDER] };
export const RESERVATION_LIST: ReservationList = { value: [RESERVATION] };

export const OPERATION_LIST: OperationList = {
  value: [
    {
      name: "Microsoft.Capacity/reservationorders/read",
      origin: "user",
      display: {
        provider: "Microsoft Capacity",
        resource: "Reservations",
        operation: "Get Reservations",
        description: "Read All Reservations",
      },
    },
  ],
};

export const APPLIED_RESERVATIONS: AppliedReservations = {
  id: `/subscriptions/${SUB_ID}/providers/microsoft.capacity/AppliedReservations/default`,
  name: "default",
  type: "Microsoft.Capacity/AppliedReservations",
  properties: {
    reservationOrderIds: {
      value: [`/providers/Microsoft.Capacity/reservationorders/${ORDER_ID}`],
    },
  },
};

export const CATALOG: readonly Catalog[] = [
  {
    resourceType: "VirtualMachines",
    name: "Standard_DS5_v2",
    terms: ["P1Y", "P3Y"],
    locations: [LOCATION],
    skuProperties: [{ name: "Cores", value: "16" }],
    restrictions: [],
  },
];
