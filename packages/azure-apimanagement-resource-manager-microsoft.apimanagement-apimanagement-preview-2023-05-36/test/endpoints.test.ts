import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";

const SERVERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_TEMPLATE = `${SERVERS_TEMPLATE}/{authsid}`;

const PATH_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
  authsid: "auth-1",
};

describe("endpoint templates", () => {
  test("every SDK endpoint path is a resolvable OpenAPI template", () => {
    const client = new OrchidClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.buildUrl(endpoint.path, PATH_PARAMS, { "api-version": "2023-05-01-preview" });
      expect(url.pathname.startsWith("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement")).toBe(
        true
      );
      expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    }
  });

  test("the two documented resources are the only path shapes in the manifest", () => {
    const shapes = new Set(
      SDK_ENDPOINTS.map((endpoint) => (endpoint.path.endsWith("/listSecrets") ? "secrets" : endpoint.path === SERVERS_TEMPLATE ? "collection" : endpoint.path === SERVER_TEMPLATE ? "item" : "other"))
    );
    expect([...shapes].sort()).toEqual(["collection", "item", "secrets"]);
  });
});
