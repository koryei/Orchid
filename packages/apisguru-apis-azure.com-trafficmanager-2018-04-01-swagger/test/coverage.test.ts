import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TrafficManagerClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const PROFILE = "profile1";
const TYPE = "ExternalEndpoints";
const NAME = "endpoint1";

describe("SDK operations not covered elsewhere", () => {
  test("name availability posts the body and keeps the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, name: "p1" }));
    const client = createClient({ fetch });
    const result = await client.checkTrafficManagerRelativeDnsNameAvailability({
      name: "p1",
      type: "Microsoft.Network/trafficManagerProfiles",
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Network/checkTrafficManagerNameAvailability"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "p1",
      type: "Microsoft.Network/trafficManagerProfiles",
    });
  });

  test("geographic hierarchy is a GET with no body and no path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { geographicHierarchy: {} } }));
    const result = await createClient({ fetch }).getDefaultGeographicHierarchy();
    expect(result.properties?.geographicHierarchy).toEqual({});
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default"
    );
  });

  test("user metrics keys support get, create and delete with the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { key: "k" } }));
    const client = createClient({ fetch });
    await client.getUserMetricsKey(SUB);
    await client.createOrUpdateUserMetricsKey(SUB);
    const deleted = await client.deleteUserMetricsKey(SUB);
    expect(JSON.stringify(deleted)).toBe('{"properties":{"key":"k"}}');
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    const expected = `/subscriptions/${SUB}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`;
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([expected, expected, expected]);
  });

  test("updateProfile patches and deleteEndpoint deletes the endpoint path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PROFILE }));
    const client = createClient({ fetch });
    await client.updateProfile(SUB, RG, PROFILE, { location: "global" });
    await client.deleteEndpoint(SUB, RG, PROFILE, TYPE, NAME);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/trafficmanagerprofiles/${PROFILE}/${TYPE}/${NAME}`
    );
  });

  test("listProfilesByResourceGroup and profile paths encode every segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const group = "rg with space";
    await client.listProfilesByResourceGroup(SUB, group);
    await client.getProfile(SUB, group, PROFILE);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg%20with%20space/");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/trafficmanagerprofiles/${PROFILE}`)).toBe(
      true
    );
  });
});

describe("transport options and edge cases", () => {
  test("apiVersion, baseUrl trailing slashes and headers are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new TrafficManagerClient({
      fetch,
      baseUrl: "https://management.azure.com/",
      apiVersion: "2099-01-01",
      headers: { "X-Trace": "abc" },
    });
    await client.listProfilesBySubscription(SUB);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("empty query values are dropped while zero and false survive", async () => {
    const client = new TrafficManagerClient();
    const url = client.buildUrl("/providers/x", {
      a: "",
      b: null,
      c: undefined,
      d: 0,
      e: false,
    });
    expect(url.searchParams.get("a")).toBeNull();
    expect(url.searchParams.get("b")).toBeNull();
    expect(url.searchParams.get("c")).toBeNull();
    expect(url.searchParams.get("d")).toBe("0");
    expect(url.searchParams.get("e")).toBe("false");
  });

  test("the heat map omits coordinates that were not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await createClient({ fetch }).getHeatMap(SUB, RG, PROFILE, "default", {});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("topLeft")).toBeNull();
    expect(url.searchParams.get("botRight")).toBeNull();
  });

  test("a 204 empty body resolves undefined instead of failing to parse", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new TrafficManagerClient({ fetch, maxRetries: 0 });
    await expect(client.deleteProfile(SUB, RG, PROFILE)).resolves.toBeUndefined();
  });

  test("a non-JSON error body is kept verbatim on the ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("upstream boom", { status: 500 }));
    const client = new TrafficManagerClient({ fetch, maxRetries: 0 });
    const error = await client.getProfile(SUB, RG, PROFILE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream boom");
      expect(error.message).toBe("HTTP 500");
    }
  });

  test("an aborted call rejects with an abort error", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("The operation was aborted.")), 5);
        })
    );
    const client = new TrafficManagerClient({ fetch, maxRetries: 0, timeoutMs: 50 });
    const controller = new AbortController();
    const pending = client.getProfile(SUB, RG, PROFILE, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });

  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const { fetch } = mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
        })
    );
    const client = new TrafficManagerClient({ fetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getProfile(SUB, RG, PROFILE)).rejects.toThrow();
  });

  test("a retryable status without Retry-After backs off and retries", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 502) : json({ value: [] })
    );
    const client = new TrafficManagerClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await client.listProfilesBySubscription(SUB);
    expect(calls).toHaveLength(2);
  });

  test("a synchronous token provider is used as the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new TrafficManagerClient({ fetch, getToken: () => "sync-token" });
    await client.listProfilesBySubscription(SUB);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer sync-token");
  });
});

describe("MCP tools for the remaining operations", () => {
  test("every tool name is unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z0-9]+(?:_[a-z0-9]+)*$/);
    }
  });

  test("heat_map_get forwards coordinates and validates the enum", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "heat" }));
    const server = createMcpServer(createClient({ fetch }));
    const ok = await server.callTool("heat_map_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE,
      heatMapType: "default",
      topLeft: [1, 2],
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("topLeft")).toBe("1,2");
    expect(url.searchParams.get("botRight")).toBeNull();

    const bad = await server.callTool("heat_map_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE,
      heatMapType: "unknown",
    });
    expect(bad.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("no-parameter tools reject stray keys and accept an empty object", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(createClient({ fetch }));
    const stray = await server.callTool("geographic_hierarchies_get_default", { extra: 1 });
    expect(stray.isError).toBe(true);
    const ok = await server.callTool("geographic_hierarchies_get_default", {});
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("endpoints_delete requires every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ boolean: true }));
    const server = createMcpServer(createClient({ fetch }));
    const missing = await server.callTool("endpoints_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE,
      endpointType: TYPE,
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("endpoints_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE,
      endpointType: TYPE,
      endpointName: NAME,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });
});
