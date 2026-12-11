import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { PATHS } from "../src/endpoints";

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "svc-orchid",
  workspaceName: "ws-default",
};

const okFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

describe("header sanitisation", () => {
  test("rejects CRLF sequences in If-Match", async () => {
    const client = new OrchidClient({ fetch: okFetch, maxRetries: 0 });
    await expect(
      client.workspaces.get({ ...SCOPE, ifMatch: "etag\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF sequences in the bearer token", async () => {
    const client = new OrchidClient({
      fetch: okFetch,
      maxRetries: 0,
      accessToken: "token\nX-Evil: 1",
    });
    await expect(client.operations.list()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(PATHS.operations)).toThrow("Unsupported protocol");
  });

  test("drops undefined and empty query values", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(PATHS.operations, {
      "api-version": "2024-03-15-preview",
      $filter: undefined,
      empty: "",
    });
    expect(url.searchParams.get("api-version")).toBe("2024-03-15-preview");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });
});
