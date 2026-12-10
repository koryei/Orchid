import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const noopFetch: FetchLike = async () => new Response("{}", { status: 200 });

describe("client hardening", () => {
  test("buildUrl keeps requests on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com", fetch: noopFetch });
    const url = client.buildUrl(
      "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/c1",
      { "api-version": "2019-08-01", skip: undefined, empty: "" }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("rejects CRLF header injection in configured headers", async () => {
    const client = new OrchidClient({
      fetch: noopFetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF injection in the bearer token", async () => {
    const client = new OrchidClient({ fetch: noopFetch, accessToken: "tok\nen", maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates non-JSON error bodies as text on ApiError", async () => {
    const client = new OrchidClient({
      fetch: async () => new Response("boom", { status: 500 }),
      maxRetries: 0,
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("boom");
    }
  });
});
