import { describe, expect, test } from "bun:test";
import { ApiError, IotHubClient, type FetchLike } from "../src/client";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(body: unknown = {}): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "optionsGroup";
const HUB = "optionsHub";

describe("client options through the shared engine", () => {
  test("apiVersion override and extra headers reach the wire", async () => {
    const { fetch, calls } = mockFetch({ value: [] });
    const client = new IotHubClient({
      fetch,
      apiVersion: "2099-01-01",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listOperations();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("an empty path parameter is rejected before dispatch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new IotHubClient({ fetch });
    await expect(client.getJob(SUBSCRIPTION, GROUP, HUB, "")).rejects.toThrow(
      "Missing path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("a non-JSON error payload is preserved as the error body", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response("<html>denied</html>", { status: 401, headers: { "Content-Type": "text/html" } });
    const client = new IotHubClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toBe("<html>denied</html>");
    }
  });

  test("operation id lookups are case sensitive and unknown ids fail loudly", async () => {
    const { fetch } = mockFetch();
    const client = new IotHubClient({ fetch });
    await expect(client.callOperation("iothubresource_get")).rejects.toThrow("Unknown operation");
  });
});
