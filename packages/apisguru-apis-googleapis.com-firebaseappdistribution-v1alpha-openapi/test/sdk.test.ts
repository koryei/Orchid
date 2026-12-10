import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FirebaseAppDistributionClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE_URL = "https://firebase.test.googleapis.invalid";

describe("SDK endpoint manifest", () => {
  test("declares 13 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("FirebaseAppDistributionClient", () => {
  test("gets an app with the app view query parameter", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ appId: "1:2:android:abc", platform: "ANDROID", aabState: "ACTIVE" }) },
    ]);
    const client = createClient({ baseUrl: BASE_URL, fetch });
    const app = await client.getApp("1:2:android:abc", "FULL");
    expect(app.aabState).toBe("ACTIVE");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/apps/1:2:android:abc");
    expect(url.searchParams.get("appView")).toBe("FULL");
  });

  test("provisions an app with a POST and no body", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = new FirebaseAppDistributionClient({ baseUrl: BASE_URL, fetch });
    await client.provisionApp("1:2:ios:def");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/v1alpha/apps/1:2:ios:def")).toBe(true);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("enables access on a release with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE_URL, fetch });
    await client.enableAccessOnRelease("1:2:android:abc", "release-1", {
      emails: ["tester@example.com"],
      groupIds: ["qa-team"],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.url.endsWith("/v1alpha/apps/1:2:android:abc/releases/release-1/enable_access")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      emails: ["tester@example.com"],
      groupIds: ["qa-team"],
    });
  });

  test("encodes resource names while preserving separators and rejects traversal", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/1/apps/a/releases/r/tests/t" }) }]);
    const client = createClient({ baseUrl: BASE_URL, fetch });
    await client.getReleaseTest("projects/1/apps/a/releases/r/tests/t 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/projects/1/apps/a/releases/r/tests/t%201");
    expect(() =>
      buildUrl(BASE_URL, "/v1alpha/{name}", { name: "projects/1/../../admin" })
    ).toThrow();
    expect(() => buildUrl(BASE_URL, "/v1alpha/apps/{mobilesdkAppId}", { mobilesdkAppId: "a b/c" })).toThrow();
  });

  test("lists release tests with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ releaseTests: [{ name: "t1" }], nextPageToken: "next" }) },
    ]);
    const client = createClient({ baseUrl: BASE_URL, fetch });
    const page = await client.listReleaseTests("projects/1/apps/a/releases/r", 25, "cursor");
    expect(page.nextPageToken).toBe("next");
    expect(page.releaseTests?.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/1/apps/a/releases/r/tests");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
  });

  test("creates a release test with the releaseTestId query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "t1" }) }]);
    const client = createClient({ baseUrl: BASE_URL, fetch });
    const created = await client.createReleaseTest(
      "projects/1/apps/a/releases/r",
      { deviceExecutions: [{ device: { model: "Nexus", version: "30" } }] },
      "smoke"
    );
    expect(created.name).toBe("t1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("releaseTestId")).toBe("smoke");
    expect(JSON.parse(calls[0]?.body ?? "{}").deviceExecutions[0].device.model).toBe("Nexus");
  });

  test("patches the test config with an update mask", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/1/apps/a/testConfig" }) }]);
    const client = createClient({ baseUrl: BASE_URL, fetch });
    const config = await client.updateTestConfig(
      "projects/1/apps/a/testConfig",
      { testDevices: [{ model: "Pixel", version: "33" }] },
      "testDevices"
    );
    expect(config.name).toBe("projects/1/apps/a/testConfig");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("testDevices");
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ token: "jwt" }) }]);
    const client = createClient({ baseUrl: BASE_URL, fetch, baseDelayMs: 1 });
    const jwt = await client.getJwt("1:2:android:abc");
    expect(jwt.token).toBe("jwt");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { message: "not found" } }) }]);
    const client = createClient({ baseUrl: BASE_URL, fetch, baseDelayMs: 1 });
    const failure = client.getUploadStatus("1:2:android:abc", "tok");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends bearer auth and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ token: "t" }) }]);
    const client = createClient({ baseUrl: BASE_URL, fetch, accessToken: "secret-token" });
    await client.getJwt("1:2:android:abc");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE_URL, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getJwt("1:2:android:abc")).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ release: { id: "r1" } }) }]);
    const context = createToolContext({ baseUrl: BASE_URL, fetch });
    const result = await callTool(
      "firebaseappdistribution_apps_release_by_hash_get",
      { mobilesdkAppId: "1:2:android:abc", uploadHash: "h1" },
      context
    );
    expect(result).toEqual({ release: { id: "r1" } });
    expect(calls[0]?.url.endsWith("/v1alpha/apps/1:2:android:abc/release_by_hash/h1")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE_URL, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("firebaseappdistribution_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("firebaseappdistribution_apps_get", { mobilesdkAppId: "" }, context)
    ).rejects.toThrow();
    await expect(
      callTool("firebaseappdistribution_apps_get", { mobilesdkAppId: "a", extra: 1 }, context)
    ).rejects.toThrow();
  });

  test("creates release notes through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const context = createToolContext({ baseUrl: BASE_URL, fetch });
    await callTool(
      "firebaseappdistribution_apps_releases_notes_create",
      { mobilesdkAppId: "1:2:android:abc", releaseId: "r1", body: { releaseNotes: { releaseNotes: "fixed" } } },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/v1alpha/apps/1:2:android:abc/releases/r1/notes")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}").releaseNotes.releaseNotes).toBe("fixed");
  });
});
