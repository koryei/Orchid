import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

const BASE = "https://firebaseappcheck.googleapis.com";
const PARAMS: Readonly<Record<string, string>> = {
  app: "projects/123/apps/1:1234567890:ios:abcdef",
  parent: "projects/123",
  name: "projects/123/services/oauth2.googleapis.com/resourcePolicies/abc",
  project: "projects/123",
};

function fill(template: string): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => PARAMS[key] ?? key);
}

describe("route table invariants", () => {
  test("every operationId is unique and namespaced", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith("firebaseappcheck."))).toBe(true);
  });

  test("every endpoint is a well-formed /v1beta/ operation", () => {
    const methods = new Set(["GET", "POST", "PATCH", "DELETE"]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(methods.has(entry.method)).toBe(true);
      expect(entry.path.startsWith("/v1beta/")).toBe(true);
      expect(entry.path.includes("//")).toBe(false);
    }
  });

  test("every templated path resolves to a same-origin URL", () => {
    const client = new OrchidClient({ fetch: (async () => new Response("{}")) as FetchLike });
    for (const entry of SDK_ENDPOINTS) {
      const url = client.buildUrl(fill(entry.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1beta/")).toBe(true);
      expect(url.pathname.includes("{")).toBe(false);
    }
  });

  test("unknown path parameters are reported instead of silently dropped", async () => {
    const client = new OrchidClient();
    await expect(client.call("GET", "/v1beta/{app}:exchangeDebugToken")).rejects.toThrow(
      "Missing required path parameter: app"
    );
  });
});
