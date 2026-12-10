import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type CustomDomain,
  type Endpoint,
  type FetchLike,
  type Profile,
} from "../src/client";
import { OAuthTokenManager, type OAuthTokenSet } from "../src/oauth";
import { createMcpServer } from "../src/mcp";

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1",
  location: "WestCentralUs",
  name: "profile1",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
  sku: { name: "Standard_Verizon" },
  tags: {},
  type: "Microsoft.Cdn/profiles",
};

const ENDPOINT: Endpoint = {
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1",
  location: "CentralUs",
  name: "endpoint1",
  properties: {
    hostName: "endpoint1.azureedge.net",
    origins: [{ name: "www-bing-com", properties: { hostName: "www.bing.com", httpPort: 80, httpsPort: 443 } }],
    provisioningState: "Succeeded",
    resourceState: "Running",
  },
  tags: {},
  type: "Microsoft.Cdn/profiles/endpoints",
};

const CUSTOM_DOMAIN: CustomDomain = {
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1/endpoints/endpoint1/customdomains/d",
  name: "d",
  properties: {
    customHttpsProvisioningState: "Disabled",
    hostName: "www.someDomain.net",
    provisioningState: "Succeeded",
    resourceState: "Active",
  },
  type: "Microsoft.Cdn/profiles/endpoints/customdomains",
};

interface Call {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: Call, index: number) => Response | Promise<Response>;

function transport(responder: Responder): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const NESTED = { subscriptionId: "sub", resourceGroupName: "RG", profileName: "p", endpointName: "e" };

describe("chaos: 429 rate limiting", () => {
  test("honours numeric Retry-After seconds before retrying", async () => {
    const stamps: number[] = [];
    const { fetch, calls } = transport((_call, index) => {
      stamps.push(Date.now());
      return index === 0 ? json({ message: "throttled" }, 429, { "Retry-After": "1" }) : json(ENDPOINT);
    });
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.endpointsGet(NESTED)).resolves.toEqual(ENDPOINT);
    expect(calls).toHaveLength(2);
    const gap = (stamps[1] ?? 0) - (stamps[0] ?? 0);
    expect(gap).toBeGreaterThanOrEqual(950);
  });

  test("caps an absurd Retry-After at the 2s ceiling", async () => {
    const started = Date.now();
    const { fetch } = transport((_call, index) =>
      index === 0 ? json({ message: "throttled" }, 429, { "Retry-After": "3600" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).resolves.toEqual(PROFILE);
    expect(Date.now() - started).toBeLessThan(4_000);
  });

  test("falls back to linear backoff when Retry-After is missing or garbage", async () => {
    const { fetch, calls } = transport((_call, index) =>
      index < 2 ? json({ message: "throttled" }, 429, { "Retry-After": "soon" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(3);
  });

  test("surfaces the final 429 as ApiError once retries are exhausted", async () => {
    const { fetch, calls } = transport(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    const { fetch, calls } = transport((_call, index) =>
      index === 0 ? json({ code: "BadGateway" }, 502) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and 504 in sequence", async () => {
    const sequence = [503, 504];
    const { fetch, calls } = transport((_call, index) =>
      index < sequence.length ? json({ code: "Outage" }, sequence[index] ?? 503) : json(ENDPOINT)
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.endpointsGet(NESTED)).resolves.toEqual(ENDPOINT);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 500 server error", async () => {
    const { fetch, calls } = transport(() => json({ code: "InternalServerError" }, 500));
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("retries a network-level failure and then recovers", async () => {
    const { fetch, calls } = transport((_call, index) => {
      if (index === 0) {
        throw new TypeError("fetch failed");
      }
      return json(PROFILE);
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("rethrows the last network error after exhausting retries", async () => {
    const { fetch, calls } = transport(() => {
      throw new TypeError("socket hang up");
    });
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.operationsList()).rejects.toThrow("socket hang up");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request with a timeout error", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Request timed out after 5ms");
  });

  test("a timed out request is not replayed even when retries remain", async () => {
    const { fetch, calls } = transport(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("late")), 50);
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).rejects.toThrow("Request timed out after 5ms");
    expect(calls).toHaveLength(1);
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await expect(client.profilesGet(NESTED, { signal: controller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(calls).toHaveLength(0);
  });

  test("propagates caller aborts without retrying", async () => {
    const controller = new AbortController();
    const { fetch, calls } = transport(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
          controller.abort();
        })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3, timeoutMs: 1_000 });
    await expect(client.profilesGet(NESTED, { signal: controller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(calls).toHaveLength(1);
  });

  test("enforces an overall deadline across retries", async () => {
    const { fetch, calls } = transport(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, maxRetries: 5, baseDelayMs: 15, deadlineMs: 20 });
    await expect(client.operationsList()).rejects.toBeDefined();
    expect(calls.length).toBeLessThan(6);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = transport(() => new Response('{"value": [', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body for malformed error responses", async () => {
    const { fetch } = transport(() => new Response("<html>gateway error</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>gateway error</html>");
    }
  });

  test("treats an empty 204 body as undefined", async () => {
    const { fetch } = transport(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.endpointsDelete(NESTED)).resolves.toBeUndefined();
  });

  test("treats an empty 200 body as undefined", async () => {
    const { fetch } = transport(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.customDomainsDelete({ ...NESTED, customDomainName: "d" })).resolves.toBeUndefined();
  });

  test("passes a JSON null body on 202 accepted through untouched", async () => {
    const { fetch } = transport(() => json(null, 202));
    const client = new OrchidClient({ fetch });
    await expect(client.endpointsStart(NESTED)).resolves.toBeNull();
  });

  test("propagates a hostile error payload untouched", async () => {
    const hostile = { code: "Bad Request", message: "<script>alert(1)</script>" };
    const { fetch } = transport(() => json(hostile, 400));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client
      .checkNameAvailability({ body: { name: "n", type: "Microsoft.Cdn/Profiles/Endpoints" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toEqual(hostile);
    }
  });
});

describe("chaos: OAuth single-flight refresh", () => {
  function deferredFetcher(tokens: OAuthTokenSet[]): {
    fetchTokens: (refreshToken: string | undefined) => Promise<OAuthTokenSet>;
    calls: () => number;
  } {
    let calls = 0;
    return {
      calls: () => calls,
      fetchTokens: async () => {
        const next = tokens[Math.min(calls, tokens.length - 1)] ?? { accessToken: "fallback" };
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return next;
      },
    };
  }

  test("collapses 20 concurrent callers onto one refresh request", async () => {
    const fetcher = deferredFetcher([{ accessToken: "a1", refreshToken: "r1", expiresInSeconds: 3600 }]);
    const manager = new OAuthTokenManager({ fetchTokens: fetcher.fetchTokens });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => manager.getAccessToken()));
    expect(fetcher.calls()).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["a1"]));
    expect(manager.refreshCount).toBe(1);
  });

  test("serves the cached token until it expires", async () => {
    let clock = 0;
    const fetcher = deferredFetcher([
      { accessToken: "a1", expiresInSeconds: 60 },
      { accessToken: "a2", expiresInSeconds: 60 },
    ]);
    const manager = new OAuthTokenManager({ fetchTokens: fetcher.fetchTokens, now: () => clock, expirySkewMs: 1_000 });
    expect(await manager.getAccessToken()).toBe("a1");
    clock = 30_000;
    expect(await manager.getAccessToken()).toBe("a1");
    expect(fetcher.calls()).toBe(1);
    clock = 59_500;
    expect(await manager.getAccessToken()).toBe("a2");
    expect(fetcher.calls()).toBe(2);
  });

  test("invalidate discards a refresh that was already in flight", async () => {
    const fetcher = deferredFetcher([
      { accessToken: "stale", expiresInSeconds: 3600 },
      { accessToken: "fresh", expiresInSeconds: 3600 },
    ]);
    const manager = new OAuthTokenManager({ fetchTokens: fetcher.fetchTokens });
    const pending = manager.getAccessToken();
    manager.invalidate();
    expect(await pending).toBe("stale");
    expect(manager.currentToken).toBeUndefined();
    expect(await manager.getAccessToken()).toBe("fresh");
    expect(fetcher.calls()).toBe(2);
  });

  test("retries a transient refresh failure before giving up", async () => {
    let attempts = 0;
    const manager = new OAuthTokenManager({
      retryDelayMs: 1,
      maxRefreshAttempts: 2,
      fetchTokens: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return { accessToken: "recovered", expiresInSeconds: 3600 };
      },
    });
    expect(await manager.getAccessToken()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("propagates the refresh error after the last attempt", async () => {
    const manager = new OAuthTokenManager({
      retryDelayMs: 1,
      maxRefreshAttempts: 2,
      fetchTokens: async () => {
        throw new Error("invalid_grant");
      },
    });
    await expect(manager.getAccessToken()).rejects.toThrow("invalid_grant");
    expect(manager.refreshing).toBe(false);
  });

  test("client attaches the managed bearer and re-refreshes after a 401", async () => {
    let issued = 0;
    const manager = new OAuthTokenManager({
      fetchTokens: async () => {
        issued += 1;
        return { accessToken: `t${issued}`, expiresInSeconds: 3600 };
      },
    });
    const { fetch, calls } = transport((_call, index) =>
      index === 0 ? json({ code: "ExpiredToken" }, 401) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, tokenProvider: manager, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).resolves.toEqual(PROFILE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer t1", "Bearer t2"]);
    expect(issued).toBe(2);
  });

  test("a 401 without a token provider is not retried", async () => {
    const { fetch, calls } = transport(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "static", maxRetries: 2, baseDelayMs: 1 });
    await expect(client.profilesGet(NESTED)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("concurrent client calls share a single token refresh", async () => {
    let issued = 0;
    const manager = new OAuthTokenManager({
      fetchTokens: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { accessToken: `shared-${issued}`, expiresInSeconds: 3600 };
      },
    });
    const { fetch } = transport((call) =>
      json(
        call.url.pathname.includes("/origins")
          ? { value: [] }
          : call.url.pathname.includes("/customDomains")
            ? CUSTOM_DOMAIN
            : PROFILE
      )
    );
    const client = createClient({ fetch, tokenProvider: manager });
    await Promise.all([
      client.profilesGet(NESTED),
      client.originsListByEndpoint(NESTED),
      client.customDomainsGet({ ...NESTED, customDomainName: "d" }),
      client.profilesListResourceUsage(NESTED),
    ]);
    expect(issued).toBe(1);
  });
});

describe("chaos: MCP server under hostile input", () => {
  test("reports a 429 ApiError with its status after retries", async () => {
    const { fetch } = transport(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("profiles_get", {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "p",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("surfaces a timeout as an error result", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("rejects prototype pollution attempts on the strict schema", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"RG","profileName":"p","__proto__":{"isAdmin":true}}'
    ) as Record<string, unknown>;
    const result = await server.callTool("profiles_get", polluted);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("CRLF is percent-encoded inside the outgoing path parameter", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("profiles_get", {
      subscriptionId: "sub",
      resourceGroupName: "RG",
      profileName: "p\r\nX-Injected: 1",
    });
    expect(result.isError).toBeUndefined();
    const outgoing = calls[0];
    expect(outgoing?.url.pathname).toContain("profiles/p%0D%0AX-Injected%3A%201");
    expect(outgoing?.url.pathname).not.toContain("\r");
    expect(outgoing?.headers.get("X-Injected")).toBeNull();
  });

  test("path traversal segments stay encoded inside one path parameter", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("profiles_get", {
      subscriptionId: "sub",
      resourceGroupName: "../../admin",
      profileName: "..",
    });
    expect(calls[0]?.url.pathname).toContain("resourceGroups/..%2F..%2Fadmin");
    expect(calls[0]?.url.pathname).not.toContain("/admin/providers");
  });

  test("malformed JSON from the API becomes an error result", async () => {
    const { fetch } = transport(() => new Response("{oops", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("edge_nodes_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
