/**
 * The single endpoint table of the IoE² API: `[operationId, method, path,
 * methodName, ...trailingArgs]`. A trailing argument named `body` is the
 * request body; any other name is a query parameter (whose wire name is that
 * name, except `embedMetadata` which is sent as `embed-metadata`).
 */
import type { EndpointSpec } from "./types";

/** One operation: `[operationId, method, path, methodName, ...trailingArgs]`. */
export type Row = readonly [string, string, string, string, ...string[]];

export const ROWS: readonly Row[] = [
  ["Account.changePassword", "POST", "/account/change-password", "changePassword", "body"],
  ["Account.places", "GET", "/account/places", "accountPlaces"],
  ["Account.newPlace", "POST", "/account/places", "accountNewPlace", "body"],
  ["Account.tokens", "GET", "/account/tokens", "accountTokens"],
  ["Account.revokeToken", "DELETE", "/account/tokens/{tokenId}", "revokeToken"],
  ["Account.users", "GET", "/account/users", "accountUsers", "embedMetadata"],
  ["Account.newUser", "POST", "/account/users", "accountNewUser", "body"],
  ["Account.deleteUser", "DELETE", "/account/users/{userId}", "deleteUser"],
  ["Account.getUser", "GET", "/account/users/{userId}", "getUser"],
  ["Account.patchUser", "PATCH", "/account/users/{userId}", "patchUser", "body"],
  ["User.getMetadata", "GET", "/account/users/{userId}/metadata", "userMetadata"],
  ["User.patchMetadata", "PATCH", "/account/users/{userId}/metadata", "patchUserMetadata", "body"],
  ["AuthAccountLogin", "POST", "/auth/login", "login", "body"],
  ["AuthRefreshToken", "POST", "/auth/refresh", "refresh", "body"],
  ["AuthResetPassword", "POST", "/auth/reset-password", "resetPassword", "body"],
  ["AuthRevokeToken", "POST", "/auth/revoke", "revoke"],
  ["Devices.get", "GET", "/devices/{deviceId}", "device"],
  ["Devices.patch", "PATCH", "/devices/{deviceId}", "patchDevice", "body"],
  ["Device.addFunctionality", "POST", "/devices/{deviceId}/functionalities", "addFunctionality", "body"],
  ["Device.getMetadata", "GET", "/devices/{deviceId}/metadata", "deviceMetadata"],
  ["Device.patchMetadata", "PATCH", "/devices/{deviceId}/metadata", "patchDeviceMetadata", "body"],
  ["Device.run", "POST", "/devices/{deviceId}/run/{action}", "runDeviceAction", "body", "functionalities"],
  ["Device.getTags", "GET", "/devices/{deviceId}/tags", "deviceTags"],
  ["Device.patchTags", "PATCH", "/devices/{deviceId}/tags", "patchDeviceTags", "body"],
  ["Functionalities.get", "GET", "/functionalities/{functionalityId}", "functionality"],
  ["Functionality.patch", "PATCH", "/functionalities/{functionalityId}", "patchFunctionality", "body"],
  ["Functionality.values", "GET", "/functionalities/{functionalityId}/attributes", "attributeValues", "names", "from", "to", "surround"],
  ["Functionality.value", "GET", "/functionalities/{functionalityId}/attributes/{attributeName}", "attributeValue"],
  ["Functionality.set", "PUT", "/functionalities/{functionalityId}/attributes/{attributeName}", "setAttribute", "body"],
  ["Functionality.getMetadata", "GET", "/functionalities/{functionalityId}/metadata", "functionalityMetadata"],
  ["Functionality.patchMetadata", "PATCH", "/functionalities/{functionalityId}/metadata", "patchFunctionalityMetadata", "body"],
  ["Functionality.run", "POST", "/functionalities/{functionalityId}/run/{action}", "runFunctionalityAction", "body"],
  ["Functionality.getTags", "GET", "/functionalities/{functionalityId}/tags", "functionalityTags"],
  ["Functionality.patchTags", "PATCH", "/functionalities/{functionalityId}/tags", "patchFunctionalityTags", "body"],
  ["Me.get", "GET", "/me", "me"],
  ["Me.patch", "PATCH", "/me", "patchMe", "body"],
  ["Notification.delete", "DELETE", "/notifications/{notificationId}", "deleteNotification"],
  ["Notifications.get", "GET", "/notifications/{notificationId}", "notification"],
  ["Notification.patch", "PATCH", "/notifications/{notificationId}", "patchNotification", "body"],
  ["Notification.getMetadata", "GET", "/notifications/{notificationId}/metadata", "notificationMetadata"],
  ["Notification.patchMetadata", "PATCH", "/notifications/{notificationId}/metadata", "patchNotificationMetadata", "body"],
  ["Me.places", "GET", "/places", "places", "embedMetadata"],
  ["Places.get", "GET", "/places/{placeId}", "place"],
  ["Place.patch", "PATCH", "/places/{placeId}", "patchPlace", "body"],
  ["Place.buses", "GET", "/places/{placeId}/buses", "buses", "withPairing"],
  ["Place.pairing", "GET", "/places/{placeId}/buses/{busId}/pairing", "pairing"],
  ["Place.openPairing", "PUT", "/places/{placeId}/buses/{busId}/pairing", "openPairing", "body"],
  ["Place.devices", "GET", "/places/{placeId}/devices", "placeDevices", "devices", "embedMetadata"],
  ["Place.Electricity.autonomy", "GET", "/places/{placeId}/electricity/autonomy", "electricityAutonomy", "when", "span"],
  ["Place.Electricity.getFlows", "GET", "/places/{placeId}/electricity/flows", "electricityFlows", "flows"],
  ["Place.Electricity.getFlowsSetup", "GET", "/places/{placeId}/electricity/flows/setup", "electricityFlowsSetup"],
  ["Place.Electricity.selfConsumption", "GET", "/places/{placeId}/electricity/self-consumption", "electricitySelfConsumption", "when", "span"],
  ["Place.functionalities", "GET", "/places/{placeId}/functionalities", "placeFunctionalities", "devices", "functionalities", "embedMetadata"],
  ["Place.getMetadata", "GET", "/places/{placeId}/metadata", "placeMetadata"],
  ["Place.patchMetadata", "PATCH", "/places/{placeId}/metadata", "patchPlaceMetadata", "body"],
  ["Place.notifications", "GET", "/places/{placeId}/notifications", "placeNotifications", "embedMetadata"],
  ["Place.newNotification", "POST", "/places/{placeId}/notifications", "placeNewNotification", "body"],
  ["Place.programs", "GET", "/places/{placeId}/programs", "placePrograms", "embedMetadata"],
  ["Place.newProgram", "POST", "/places/{placeId}/programs", "placeNewProgram", "body"],
  ["Place.run", "POST", "/places/{placeId}/run/{action}", "runPlaceAction", "body", "devices", "functionalities"],
  ["Program.delete", "DELETE", "/programs/{programId}", "deleteProgram"],
  ["Programs.get", "GET", "/programs/{programId}", "program"],
  ["Program.patch", "PATCH", "/programs/{programId}", "patchProgram", "body"],
  ["Program.log", "GET", "/programs/{programId}/log", "programLog", "from", "to"],
  ["Program.getMetadata", "GET", "/programs/{programId}/metadata", "programMetadata"],
  ["Program.patchMetadata", "PATCH", "/programs/{programId}/metadata", "patchProgramMetadata", "body"],
  ["Program.run", "POST", "/programs/{programId}/run", "runProgram"],
];

const PATH_PARAM = /\{([^}]+)\}/g;

/** Path parameter names of an endpoint path, in order of appearance. */
export function pathKeysOf(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));
