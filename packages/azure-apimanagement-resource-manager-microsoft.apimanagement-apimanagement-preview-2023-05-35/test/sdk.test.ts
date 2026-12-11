import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { COLLECTION, startMockServer, type MockHandle } from "./mock-server.js";

let mock: MockHandle;

beforeAll(() => {
  mock = startMockServer();
});

afterAll(() => {
  mock.stop();
});

describe("SDK endpoint manifest", () => {
  test("declares one unique operation covering the spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.operationId).toBe("TagResource_ListByService");
    expect(endpoint?.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("lists tag resources with encoded path and query parameters", async () => {
    mock.reset();
    mock.plan({ body: COLLECTION });
    const client = createClient({ baseUrl: mock.baseUrl, subscriptionId: "sub-1" });
    const result = await client.listTagResources("rg one", "svc", { $top: 5, $skip: 2, $filter: "name eq 'pet'" });
    expect(result.count).toBe(1);
    expect(result.value[0]?.api?.displayName).toBe("Pet Store");
    const call = mock.captured[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%20one/providers/Microsoft.ApiManagement/service/svc/tagResources"
    );
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("2");
    expect(call?.search.get("$filter")).toBe("name eq 'pet'");
    expect(call?.search.get("api-version")).toBe("2023-05-01-preview");
  });

  test("sends the bearer token and honours the api version override", async () => {
    mock.reset();
    mock.plan({ body: COLLECTION });
    const client = new ApiManagementClient({ baseUrl: mock.baseUrl, subscriptionId: "sub-2", token: "secret-token" });
    await client.TagResource_ListByService("rg", "svc", { apiVersion: "2024-05-01" });
    expect(mock.captured[0]?.authorization).toBe("Bearer secret-token");
    expect(mock.captured[0]?.search.get("api-version")).toBe("2024-05-01");
    expect(mock.captured[0]?.pathname).toContain("/subscriptions/sub-2/");
  });

  test("retries 503 responses and then succeeds", async () => {
    mock.reset();
    mock.plan({ status: 503, body: "unavailable" });
    mock.plan({ body: COLLECTION });
    const client = createClient({ baseUrl: mock.baseUrl, subscriptionId: "sub-3", baseDelayMs: 1 });
    const result = await client.listTagResources("rg", "svc");
    expect(result.count).toBe(1);
    expect(mock.captured.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    mock.reset();
    mock.plan({ status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) });
    const client = createClient({ baseUrl: mock.baseUrl, subscriptionId: "sub-4", baseDelayMs: 1 });
    let caught: unknown;
    try {
      await client.listTagResources("rg", "svc");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
    expect((caught as ApiError).body).toEqual({ error: { code: "NotFound", message: "missing" } });
  });

  test("rejects traversal path parameters and CRLF header injection", () => {
    expect(() =>
      buildUrl(mock.baseUrl, "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("requires a subscription id before issuing a request", () => {
    mock.reset();
    const client = createClient({ baseUrl: mock.baseUrl });
    expect(() => client.listTagResources("rg", "svc")).toThrow("subscriptionId is required");
    expect(mock.captured.length).toBe(0);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: mock.baseUrl,
      subscriptionId: "sub-5",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.listTagResources("rg", "svc")).rejects.toThrow();
  });
});
