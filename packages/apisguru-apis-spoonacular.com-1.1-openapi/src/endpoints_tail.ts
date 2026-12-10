import type { EndpointSpec } from "./client";

/**
 * Trailing resource groups of the spoonacular OpenAPI document: the recipe
 * taste widgets and the user connection endpoint.
 */
export const TAIL_ENDPOINTS = [
  { method: "GET", path: "/recipes/{id}/tasteWidget", operationId: "visualizeRecipeTasteByID" },
  { method: "GET", path: "/recipes/{id}/tasteWidget.json", operationId: "getRecipeTasteByID" },
  { method: "GET", path: "/recipes/{id}/tasteWidget.png", operationId: "recipeTasteByIDImage" },
  { method: "POST", path: "/users/connect", operationId: "connectUser" },
] as const satisfies readonly EndpointSpec[];
