/** `METHOD path operationId` rows, one per OpenAPI operation. */
const CAP = "/providers/Microsoft.Capacity";
const SUB = "/subscriptions/{subscriptionId}";
const ORDER = `${CAP}/reservationOrders/{reservationOrderId}`;
const RES = `${ORDER}/reservations/{reservationId}`;

export const ROUTES: readonly string[] = [
  `POST ${CAP}/calculatePrice ReservationOrder_Calculate`,
  `GET ${CAP}/operations Operation_List`,
  `GET ${CAP}/reservationOrders ReservationOrder_List`,
  `GET ${ORDER} ReservationOrder_Get`,
  `PUT ${ORDER} ReservationOrder_Purchase`,
  `POST ${ORDER}/merge Reservation_Merge`,
  `GET ${ORDER}/reservations Reservation_List`,
  `GET ${RES} Reservation_Get`,
  `PATCH ${RES} Reservation_Update`,
  `POST ${RES}/availableScopes Reservation_AvailableScopes`,
  `GET ${RES}/revisions Reservation_ListRevisions`,
  `POST ${ORDER}/split Reservation_Split`,
  `GET ${SUB}${CAP}/appliedReservations GetAppliedReservationList`,
  `GET ${SUB}${CAP}/catalogs GetCatalog`,
];
