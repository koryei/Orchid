import type { EndpointRow } from "./types";

const BASE = "/walletobjects/v1";

export const part1: EndpointRow[] = [
  { method: "GET", path: `${BASE}/eventTicketClass`, operationId: "walletobjects.eventticketclass.list" },
  { method: "POST", path: `${BASE}/eventTicketClass`, operationId: "walletobjects.eventticketclass.insert" },
  { method: "GET", path: `${BASE}/eventTicketClass/{resourceId}`, operationId: "walletobjects.eventticketclass.get" },
  { method: "PATCH", path: `${BASE}/eventTicketClass/{resourceId}`, operationId: "walletobjects.eventticketclass.patch" },
  { method: "PUT", path: `${BASE}/eventTicketClass/{resourceId}`, operationId: "walletobjects.eventticketclass.update" },
  { method: "POST", path: `${BASE}/eventTicketClass/{resourceId}/addMessage`, operationId: "walletobjects.eventticketclass.addmessage" },
  { method: "GET", path: `${BASE}/eventTicketObject`, operationId: "walletobjects.eventticketobject.list" },
  { method: "POST", path: `${BASE}/eventTicketObject`, operationId: "walletobjects.eventticketobject.insert" },
  { method: "GET", path: `${BASE}/eventTicketObject/{resourceId}`, operationId: "walletobjects.eventticketobject.get" },
  { method: "PATCH", path: `${BASE}/eventTicketObject/{resourceId}`, operationId: "walletobjects.eventticketobject.patch" },
  { method: "PUT", path: `${BASE}/eventTicketObject/{resourceId}`, operationId: "walletobjects.eventticketobject.update" },
  { method: "POST", path: `${BASE}/eventTicketObject/{resourceId}/addMessage`, operationId: "walletobjects.eventticketobject.addmessage" },
  { method: "POST", path: `${BASE}/eventTicketObject/{resourceId}/modifyLinkedOfferObjects`, operationId: "walletobjects.eventticketobject.modifylinkedofferobjects" },
  { method: "GET", path: `${BASE}/flightClass`, operationId: "walletobjects.flightclass.list" },
  { method: "POST", path: `${BASE}/flightClass`, operationId: "walletobjects.flightclass.insert" },
  { method: "GET", path: `${BASE}/flightClass/{resourceId}`, operationId: "walletobjects.flightclass.get" },
  { method: "PATCH", path: `${BASE}/flightClass/{resourceId}`, operationId: "walletobjects.flightclass.patch" },
  { method: "PUT", path: `${BASE}/flightClass/{resourceId}`, operationId: "walletobjects.flightclass.update" },
  { method: "POST", path: `${BASE}/flightClass/{resourceId}/addMessage`, operationId: "walletobjects.flightclass.addmessage" },
  { method: "GET", path: `${BASE}/flightObject`, operationId: "walletobjects.flightobject.list" },
  { method: "POST", path: `${BASE}/flightObject`, operationId: "walletobjects.flightobject.insert" },
  { method: "GET", path: `${BASE}/flightObject/{resourceId}`, operationId: "walletobjects.flightobject.get" },
  { method: "PATCH", path: `${BASE}/flightObject/{resourceId}`, operationId: "walletobjects.flightobject.patch" },
  { method: "PUT", path: `${BASE}/flightObject/{resourceId}`, operationId: "walletobjects.flightobject.update" },
  { method: "POST", path: `${BASE}/flightObject/{resourceId}/addMessage`, operationId: "walletobjects.flightobject.addmessage" },
];
