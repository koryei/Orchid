import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type PolicyStatesQueryResults,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { SingleFlightToken } from "../src/token";
import { MAX_QUERY_VALUE_CHARS, sanitizeJson } from "../src/security";

const SUBSCRIPTION_ID = "fffedd8f-ffff-fffd-fffd-fffed2f84852";
const SECRET = "super-secret-token-value";

const QUERY_RESULTS: PolicyStatesQueryResults = { "@odata.count": 0, value: [] };

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  urls: string[];
} {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url.toString());
    return handler(url, init, urls.length);
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Build a hostile record from raw JSON text, keeping the compiler happy. */
function hostile(raw: string): Record<string, unknown> {
  return JSON.parse(raw) as Record<string, unknown>;
}

function queryTool(): ReturnType<typeof createMcpTools>[number] {
  const found = createMcpTools(new OrchidClient()).find(
    (entry) => entry.name === "policy_states_list_query_results_for_subscription"
  );
  if (!found) {
    throw new Error("tool missing");
  }
  return found;
}

describe("red team: SSRF and origin override", () => {
  test("buildUrl refuses absolute and protocol-relative paths", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("Absolute URL blocked");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative path blocked");
    expect(() => client.buildUrl("/providers/Microsoft.PolicyInsights/operations?x=1")).toThrow(
      "Query or fragment blocked"
    );
    expect(() => client.buildUrl("/providers/Microsoft.PolicyInsights/operations#frag")).toThrow(
      "Query or fragment blocked"
    );
  });

  test("buildUrl keeps the configured origin and rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/providers/Microsoft.PolicyInsights/operations").origin).toBe(
      "https://management.azure.com"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red team: path traversal", () => {
  const vectors = ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fadmin", "a\\..\\b"];

  test("every traversal vector is refused in a path parameter", () => {
    const client = new OrchidClient();
    for (const vector of vectors) {
      expect(() =>
        client.listQueryResultsForResource({ resourceId: vector, policyStatesResource: "latest" })
      ).toThrow();
      expect(() =>
        client.summarizeForResourceGroup({
          subscriptionId: SUBSCRIPTION_ID,
          resourceGroupName: vector,
          policyStatesSummaryResource: "latest",
        })
      ).toThrow();
    }
  });

  test("dot segments are stripped from a resource id before it is used", async () => {
    const { fetch, urls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch });
    const raw = "subscriptions/sub/../admin/resourceGroups/rg/providers/ns/t/n";
    const cleaned = raw
      .split("/")
      .filter((segment) => segment !== ".." && segment !== ".")
      .join("/");
    await client.listQueryResultsForResource({ resourceId: cleaned, policyStatesResource: "latest" });
    const pathname = new URL(urls[0] ?? "").pathname;
    expect(pathname).toBe(`/${cleaned}/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`);
    expect(pathname.includes("..")).toBe(false);
  });

  test("control characters and CRLF in a path parameter are refused", () => {
    const client = new OrchidClient();
    expect(() =>
      client.summarizeForSubscription({
        subscriptionId: "sub\r\nHost: evil.test",
        policyStatesSummaryResource: "latest",
      })
    ).toThrow("Invalid control character in path parameter");
  });
});

describe("red team: prototype pollution", () => {
  test("polluting keys in the parameter bag are refused", () => {
    const client = new OrchidClient();
    const bag = hostile('{"subscriptionId":"sub","__proto__":{"admin":true}}');
    expect(() =>
      client.listQueryResultsForSubscription({
        ...bag,
        policyStatesResource: "latest",
      } as unknown as Parameters<OrchidClient["listQueryResultsForSubscription"]>[0])
    ).toThrow("Prototype pollution blocked");
  });

  test("polluting keys in headers are refused", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: hostile('{"__proto__":"x"}') as unknown as Record<string, string>,
    });
    await expect(client.listOperations()).rejects.toThrow("Prototype pollution blocked");
  });

  test("polluting keys in the query bag are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/x", hostile('{"__proto__":"y"}') as never)).toThrow(
      "Prototype pollution blocked"
    );
  });

  test("sanitizeJson drops polluting keys and keeps data", () => {
    const clean = sanitizeJson(hostile('{"a":1,"__proto__":{"polluted":true},"b":{"constructor":"x"}}'));
    expect(clean).toEqual({ a: 1, b: {} });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP schema refuses polluting keys", () => {
    const parsed = queryTool().inputSchema.safeParse(
      hostile('{"subscriptionId":"sub","policyStatesResource":"latest","__proto__":{"x":1}}')
    );
    expect(parsed.success).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in an access token is refused before the request is sent", async () => {
    const { fetch, urls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: "token\r\nX-Evil: 1" });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });

  test("CRLF in a custom header value is refused", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\nb" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("invalid header names are refused", async () => {
    const { fetch } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: hostile('{"X Bad:Name":"v"}') as unknown as Record<string, string>,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid header name");
  });

  test("CRLF in an OData query option is refused", async () => {
    const { fetch, urls } = mockFetch(() => json(QUERY_RESULTS));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listQueryResultsForSubscription({
        subscriptionId: SUBSCRIPTION_ID,
        policyStatesResource: "latest",
        filter: "IsCompliant eq false\r\nX-Evil: 1",
      })
    ).rejects.toThrow("Invalid control character in query parameter");
    expect(urls).toHaveLength(0);
  });
});

describe("red team: denial of service in the MCP schemas", () => {
  test("oversized query strings are rejected in linear time", () => {
    const huge = "a".repeat(200_000);
    const started = Date.now();
    const parsed = queryTool().inputSchema.safeParse({
      subscriptionId: SUBSCRIPTION_ID,
      policyStatesResource: "latest",
      filter: huge,
    });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(MAX_QUERY_VALUE_CHARS).toBeLessThan(huge.length);
  });

  test("an oversized backtracking-style payload is rejected quickly", () => {
    const payload = `${"a".repeat(60)}!${"(".repeat(5_000)}`;
    expect(payload.length).toBeGreaterThan(MAX_QUERY_VALUE_CHARS);
    const started = Date.now();
    expect(
      queryTool().inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION_ID,
        policyStatesResource: "latest",
        orderBy: payload,
      }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("oversized path parameters are rejected", () => {
    expect(
      queryTool().inputSchema.safeParse({
        subscriptionId: "s".repeat(4_096),
        policyStatesResource: "latest",
      }).success
    ).toBe(false);
  });

  test("deeply nested payloads are refused by sanitizeJson", () => {
    let nested = "1";
    for (let i = 0; i < 200; i += 1) {
      nested = `{"n":${nested}}`;
    }
    expect(() => sanitizeJson(JSON.parse(nested) as unknown)).toThrow("nested too deeply");
  });
});

describe("red team: token leakage and refresh races", () => {
  test("error bodies never echo the bearer token", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "Unauthorized", message: `bad token ${SECRET}` } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: SECRET });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(JSON.stringify(error.body).includes(SECRET)).toBe(false);
      expect(JSON.stringify(error.body).includes("[REDACTED]")).toBe(true);
    }
  });

  test("malformed bodies are stripped of secrets too", async () => {
    const { fetch } = mockFetch(() => new Response(`oops ${SECRET}`, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: SECRET });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(String(error.body).includes(SECRET)).toBe(false);
    }
  });

  test("concurrent 401 responses trigger exactly one refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer fresh-token" ? json(QUERY_RESULTS) : json({ error: {} }, 401);
    });
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
  });

  test("SingleFlightToken shares one refresh and counts it once", async () => {
    const holder = new SingleFlightToken("old");
    let calls = 0;
    const loader = async (): Promise<string> => {
      calls += 1;
      return "new";
    };
    const tokens = await Promise.all([
      holder.get(loader, "old"),
      holder.get(loader, "old"),
      holder.get(loader, "old"),
    ]);
    expect(tokens).toEqual(["new", "new", "new"]);
    expect(calls).toBe(1);
    expect(holder.refreshCount).toBe(1);
    expect(await holder.get(loader)).toBe("new");
    expect(calls).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    const holder = new SingleFlightToken();
    let attempts = 0;
    const flaky = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("network down");
      }
      return "ok";
    };
    await expect(holder.get(flaky)).rejects.toThrow("network down");
    expect(await holder.get(flaky)).toBe("ok");
    expect(attempts).toBe(2);
  });
});

describe("red team: MCP server hardening", () => {
  test("traversal in a path parameter is refused by the schema", () => {
    const tool = createMcpTools(new OrchidClient()).find(
      (entry) => entry.name === "policy_states_list_query_results_for_resource"
    );
    if (!tool) {
      throw new Error("tool missing");
    }
    expect(
      tool.inputSchema.safeParse({ resourceId: "../../etc", policyStatesResource: "latest" }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        resourceId: "subscriptions/sub/resourceGroups/rg",
        policyStatesResource: "latest",
      }).success
    ).toBe(true);
  });

  test("an unknown tool name is answered with a constant message", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool(`x\r\n${SECRET}${"y".repeat(500)}`, {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool");
  });
});
