import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TimeoutError,
  retryAfterMs,
  type FetchLike,
  type WorkspaceScope,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const scope: WorkspaceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "chaosRg",
  operationalInsightsResourceProvider: "Microsoft.OperationalInsights",
  workspaceName: "chaosWorkspace",
};

const WORKSPACE =
  `/subscriptions/${scope.subscriptionId}/resourceGroups/chaosRg` +
  `/providers/Microsoft.OperationalInsights/workspaces/chaosWorkspace/providers/Microsoft.SecurityInsights`;

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | undefined;
}

type Responder = (call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>;

/** Stateful mock HTTP transport: the responder sees the running call count. */
function chaosFetch(responder: Responder): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? undefined,
    });
    return responder(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** A fetch that never resolves until the attempt signal aborts. */
const hangingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    const fail = (): void => {
      const error = new Error("The operation was aborted");
      error.name = "AbortError";
      reject(error);
    };
    if (signal?.aborted) {
      fail();
      return;
    }
    signal?.addEventListener("abort", fail, { once: true });
  });

describe("Chaos: 429 rate limiting with Retry-After", () => {
  test("honours delta-seconds Retry-After then succeeds", async () => {
    const { fetch, calls } = chaosFetch((call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [{ name: "op" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [{ name: "op" }] });
    expect(calls).toHaveLength(2);
  });

  test("backoff grows exponentially when Retry-After is absent", async () => {
    const started = Date.now();
    const { fetch, calls } = chaosFetch((call) =>
      call <= 2 ? json({ error: { code: "TooManyRequests" } }, 429) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 10, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
  });

  test("exhausted 429 retries surface ApiError with redacted body", async () => {
    const { fetch, calls } = chaosFetch(() =>
      json({ error: { code: "TooManyRequests", message: "Bearer leaked-token-value" } }, 429, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(JSON.stringify(error.body)).not.toContain("leaked-token-value");
    }
    expect(calls).toHaveLength(3);
  });

  test("Retry-After HTTP-date is honoured and clamped", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(retryAfterMs("Tue, 01 Jan 2024 00:00:05 GMT", 1, 10, now)).toBe(5_000);
    expect(retryAfterMs("Tue, 01 Jan 2024 00:00:05 GMT", 1, 10, now + 60_000)).toBe(10);
    expect(retryAfterMs("not-a-date", 3, 10)).toBe(40);
    expect(retryAfterMs(null, 1, 10)).toBe(10);
    expect(retryAfterMs("99999", 1, 10)).toBe(30_000);
  });

  test("Retry-After: 0 falls back to base backoff instead of busy looping", () => {
    expect(retryAfterMs("0", 2, 25)).toBe(50);
    expect(retryAfterMs("-5", 1, 25)).toBe(25);
  });
});

describe("Chaos: transient 5xx outages", () => {
  test("retries 502 then 503 then succeeds", async () => {
    const { fetch, calls } = chaosFetch((call) => {
      if (call === 1) return json({ error: { code: "BadGateway" } }, 502);
      if (call === 2) return json({ error: { code: "Unavailable" } }, 503);
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, scope, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.call("AlertRules_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE}/alertRules`);
  });

  test("retries 504 and preserves the final status", async () => {
    const { fetch, calls } = chaosFetch((call) =>
      call === 1 ? empty(504) : json({ error: { code: "GatewayTimeout" } }, 504)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 500", async () => {
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "InternalServerError" } }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.call("Operations_List")).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("retries a thrown network TypeError then recovers", async () => {
    const { fetch, calls } = chaosFetch((call) => {
      if (call === 1) {
        throw new TypeError("fetch failed");
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("exhausted network failures surface a stable error message", async () => {
    const { fetch, calls } = chaosFetch(() => {
      throw new TypeError("fetch failed");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.call("Operations_List")).rejects.toThrow(
      "Request failed: GET /providers/Microsoft.SecurityInsights/operations"
    );
    expect(calls).toHaveLength(2);
  });

  test("non-transient programming errors are not retried", async () => {
    const { fetch, calls } = chaosFetch(() => {
      throw new RangeError("boom");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.call("Operations_List")).rejects.toThrow("boom");
    expect(calls).toHaveLength(1);
  });

  test("truncated response stream is retried as a transient failure", async () => {
    const { fetch, calls } = chaosFetch((call) => {
      if (call === 1) {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"value": ['));
            controller.error(new TypeError("terminated"));
          },
        });
        return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });
});

describe("Chaos: AbortController timeouts", () => {
  test("per-attempt timeout rejects with TimeoutError after exhausting retries", async () => {
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.message).toContain("Request timed out after 5ms");
    }
  });

  test("a slow attempt is retried and the next fast attempt wins", async () => {
    let call = 0;
    const fetch: FetchLike = async (_input, init) => {
      call += 1;
      if (call === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              const error = new Error("aborted");
              error.name = "AbortError";
              reject(error);
            },
            { once: true }
          );
        });
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(call).toBe(2);
  });

  test("caller abort signal short-circuits before any request", async () => {
    const { fetch, calls } = chaosFetch(() => json({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch });
    await expect(client.call("Operations_List", { signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(calls).toHaveLength(0);
  });

  test("caller abort during an in-flight request rejects as aborted, not timeout", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 1_000, baseDelayMs: 1 });
    const pending = client.call("Operations_List", { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("Request aborted");
  });
});

describe("Chaos: malformed payloads and empty responses", () => {
  test("malformed JSON on a 2xx response throws ApiError", async () => {
    const { fetch } = chaosFetch(() => new Response('{"value": [', { status: 200 }));
    const client = new OrchidClient({ fetch });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("malformed JSON on an error response keeps the raw body", async () => {
    const { fetch } = chaosFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 responses resolve to undefined for delete operations", async () => {
    const { fetch, calls } = chaosFetch(() => empty(204));
    const client = new OrchidClient({ fetch, scope });
    await expect(client.call("AlertRules_Delete", { params: { ruleId: "rule1" } })).resolves.toBeUndefined();
    await expect(
      client.call("CaseRelations_DeleteRelation", { params: { caseId: "case1", relationName: "rel1" } })
    ).resolves.toBeUndefined();
    expect(calls.map((recorded) => recorded.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const { fetch } = chaosFetch(() => empty(200));
    const client = new OrchidClient({ fetch, scope });
    await expect(client.call("Bookmarks_Get", { params: { bookmarkId: "bk1" } })).resolves.toBeUndefined();
  });

  test("null JSON body is preserved for GET responses", async () => {
    const { fetch } = chaosFetch(() => json(null, 200));
    const client = new OrchidClient({ fetch, scope });
    await expect(client.call("Cases_Get", { params: { caseId: "case1" } })).resolves.toBeNull();
  });

  test("deeply nested error payloads are redacted without stack overflow", async () => {
    let nested: Record<string, unknown> = { access_token: "SECRET-VALUE" };
    for (let depth = 0; depth < 40; depth += 1) {
      nested = { child: nested };
    }
    const { fetch } = chaosFetch(() => json({ error: nested }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain("SECRET-VALUE");
    }
  });
});

describe("Chaos: OAuth refresh races", () => {
  test("concurrent 401s share exactly one refresh (single-flight)", async () => {
    let refreshes = 0;
    const tokens: string[] = [];
    const { fetch, calls } = chaosFetch((call, _url, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      tokens.push(auth);
      return call <= 3 ? json({ error: { code: "Expired" } }, 401) : json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      scope,
      maxRetries: 1,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.call("AlertRules_List"), client.call("Bookmarks_List"), client.call("Cases_List")]);
    expect(calls).toHaveLength(6);
    expect(refreshes).toBe(2);
    expect(tokens[0]).toBe("Bearer token-1");
    expect(tokens[3]).toBe("Bearer token-2");
  });

  test("a rejected token provider is retried by the next call", async () => {
    let attempts = 0;
    const { fetch } = chaosFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      token: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "token-ok";
      },
    });
    await expect(client.call("Operations_List")).rejects.toThrow("token endpoint unavailable");
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a token with CRLF is rejected before it is sent", async () => {
    const { fetch, calls } = chaosFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: async () => "abc\r\nX-Injected: 1" });
    await expect(client.call("Operations_List")).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });

  test("static token is sent verbatim on every call", async () => {
    const { fetch, calls } = chaosFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: "static-token" });
    await client.call("Operations_List");
    await client.call("Operations_List");
    expect(calls.map((recorded) => recorded.headers.get("Authorization"))).toEqual([
      "Bearer static-token",
      "Bearer static-token",
    ]);
  });

  test("invalidateToken forces exactly one new refresh", async () => {
    let refreshes = 0;
    const { fetch } = chaosFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      token: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.call("Operations_List"), client.call("Operations_List")]);
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.call("Operations_List");
    expect(refreshes).toBe(2);
    client.invalidateToken();
    client.invalidateToken();
    await Promise.all([
      client.call("Operations_List"),
      client.call("Operations_List"),
      client.call("Operations_List"),
    ]);
    expect(refreshes).toBe(3);
  });

  test("401 without a token provider is not retried", async () => {
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, token: "static-token", maxRetries: 3 });
    await expect(client.call("Operations_List")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("a persistent 401 loop is bounded by the refresh guard", async () => {
    let refreshes = 0;
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "Expired" } }, 401));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      token: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.call("Operations_List")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(2);
    expect(refreshes).toBe(2);
  });

  test("401 during a retryable outage still refreshes once then retries", async () => {
    const seen: number[] = [];
    const { fetch } = chaosFetch((call) => {
      seen.push(call);
      if (call === 1) return json({ error: { code: "Expired" } }, 401);
      if (call === 2) return json({ error: { code: "Unavailable" } }, 503);
      return json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      token: async () => "fresh-token",
    });
    await expect(client.call("Operations_List")).resolves.toEqual({ value: [] });
    expect(seen).toEqual([1, 2, 3]);
  });

  test("MCP tools inherit the single-flight token across a burst of calls", async () => {
    let refreshes = 0;
    const { fetch } = chaosFetch(() => json({ value: [] }));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        token: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 3));
          return `token-${refreshes}`;
        },
      })
    );
    const results = await Promise.all([
      server.callTool("bookmarks_list", scope),
      server.callTool("cases_list", scope),
      server.callTool("entities_list", scope),
    ]);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
    expect(refreshes).toBe(1);
  });

  test("MCP error results never leak a refreshed token", async () => {
    let refreshes = 0;
    const { fetch } = chaosFetch(() =>
      json({ error: { code: "Forbidden", message: "Bearer eyJhbGciOiJIUzI1NiJ9.payload" } }, 403)
    );
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        maxRetries: 0,
        token: async () => {
          refreshes += 1;
          return "secret-token-value";
        },
      })
    );
    const result = await server.callTool("alert_rules_list", scope);
    expect(result.isError).toBe(true);
    const rendered = result.content.map((block) => block.text).join("\n");
    expect(rendered).not.toContain("secret-token-value");
    expect(rendered).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(rendered.startsWith("403:")).toBe(true);
    expect(refreshes).toBe(1);
  });
});

describe("Chaos: stateful mock sequences", () => {
  test("stateful resource lifecycle create, read, update and delete", async () => {
    const store = new Map<string, { name: string; properties: { title: string } }>();
    const { fetch, calls } = chaosFetch((_call, url, init) => {
      const path = url.pathname;
      const key = path.slice(path.lastIndexOf("/") + 1);
      if (init?.method === "PUT") {
        const parsed = JSON.parse(String(init.body)) as { properties: { title: string } };
        store.set(key, { name: key, properties: parsed.properties });
        return json(store.get(key), 201);
      }
      if (init?.method === "DELETE") {
        store.delete(key);
        return empty(204);
      }
      const found = store.get(key);
      return found ? json(found) : json({ error: { code: "NotFound" } }, 404);
    });
    const client = new OrchidClient({ fetch, scope });
    const caseId = { caseId: "case1" };
    await client.call("Cases_CreateOrUpdate", { params: caseId, body: { properties: { title: "first" } } });
    await expect(client.call("Cases_Get", { params: caseId })).resolves.toEqual({
      name: "case1",
      properties: { title: "first" },
    });
    await client.call("Cases_CreateOrUpdate", { params: caseId, body: { properties: { title: "second" } } });
    await expect(client.call("Cases_Get", { params: caseId })).resolves.toEqual({
      name: "case1",
      properties: { title: "second" },
    });
    await client.call("Cases_Delete", { params: caseId });
    await expect(client.call("Cases_Get", { params: caseId })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(6);
  });

  test("OData paging follows nextLink without leaking query params", async () => {
    const { fetch, calls } = chaosFetch((call) =>
      call === 1
        ? json({ value: [{ name: "a" }], nextLink: "https://management.azure.com/next?$skipToken=abc" })
        : json({ value: [{ name: "b" }] })
    );
    const client = new OrchidClient({ fetch, scope });
    const page = { value: [{ name: "" }], nextLink: "" };
    const first = await client.call<typeof page>("Cases_List", { query: { top: 1 } });
    expect(first.nextLink).toContain("$skipToken=abc");
    const second = await client.call<typeof page>("Cases_List", { query: { skipToken: "abc" } });
    expect(second.value).toEqual([{ name: "b" }]);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.searchParams.get("$skipToken")).toBe("abc");
    expect(url.searchParams.get("$top")).toBeNull();
  });

  test("concurrent mutations against one client stay isolated", async () => {
    const { fetch } = chaosFetch((_call, url, init) => {
      const key = url.pathname.slice(url.pathname.lastIndexOf("/") + 1);
      const parsed = JSON.parse(String(init?.body)) as { properties: { title: string } };
      return json({ name: key, properties: parsed.properties });
    });
    const client = new OrchidClient({ fetch, scope });
    const results = await Promise.all(
      Array.from({ length: 8 }, (_value, index) =>
        client.call<{ name: string }>("Cases_CreateOrUpdate", {
          params: { caseId: `case-${index}` },
          body: { properties: { title: `title-${index}` } },
        })
      )
    );
    expect(results.map((result) => result.name)).toEqual(
      Array.from({ length: 8 }, (_value, index) => `case-${index}`)
    );
  });

  test("MCP callTool dispatches every endpoint family against the chaos transport", async () => {
    const { fetch, calls } = chaosFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, scope }));
    const names = [
      "operations_list",
      "alert_rule_templates_list",
      "bookmarks_list",
      "data_connectors_list",
      "entity_queries_list",
      "office_consents_list",
      "product_settings_get",
    ];
    for (const name of names) {
      const input =
        name === "product_settings_get" ? { ...scope, settingsName: "UEBA" } : name === "operations_list" ? {} : scope;
      const result = await server.callTool(name, input);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(names.length);
  });

  test("MCP input schema rejects an oversized OData top", async () => {
    const { fetch, calls } = chaosFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, scope }));
    const result = await server.callTool("cases_list", { ...scope, top: 5_000 });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP handler reports a timeout as a redacted error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("bookmarks_list", scope);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });
});
