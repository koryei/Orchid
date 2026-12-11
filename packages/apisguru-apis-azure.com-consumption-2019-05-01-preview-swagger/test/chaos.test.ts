import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type Budget, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const SCOPE = `subscriptions/${SUB_ID}`;
const BUDGET: Budget = {
  id: `/${SCOPE}/providers/Microsoft.Consumption/budgets/TestBudget`,
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  properties: { amount: 100.65, category: "Cost" },
};
const TAGS = { properties: { tags: [{ key: "Department" }] } };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function recordingFetch(
  handler: (call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function scriptedFetch(
  steps: readonly (() => Response | Promise<Response>)[]
): { fetch: FetchLike; count: () => number } {
  let index = 0;
  return {
    fetch: async () => {
      const step = steps[Math.min(index, steps.length - 1)];
      index += 1;
      if (!step) {
        throw new Error("scripted fetch exhausted");
      }
      return step();
    },
    count: () => index,
  };
}

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new Error("the operation was aborted"));
      });
    });
}

describe("429 rate limiting", () => {
  test("retries a 429 carrying Retry-After and then succeeds", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.01" }) : json(BUDGET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const budget = await client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" });
    expect(budget.name).toBe("TestBudget");
    expect(calls).toHaveLength(2);
  });

  test("waits at least the Retry-After duration before the next attempt", async () => {
    const { fetch } = scriptedFetch([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.02" }),
      () => json(BUDGET),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" });
    expect(performance.now() - started).toBeGreaterThanOrEqual(15);
  });

  test("falls back to the exponential base delay for a non-numeric Retry-After", async () => {
    const { fetch, count } = scriptedFetch([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "not-a-number" }),
      () => json(BUDGET),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(count()).toBe(2);
  });

  test("surfaces a parsed ApiError once 429 retries are exhausted", async () => {
    const { fetch, calls } = recordingFetch(() =>
      json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0.001" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.tagsGet({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests", message: "slow down" } });
    }
    expect(calls).toHaveLength(3);
  });
});

describe("transient outage retries", () => {
  test("retries a 502 gateway error", async () => {
    const { fetch, count } = scriptedFetch([() => json({ code: "BadGateway" }, 502), () => json(BUDGET)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(count()).toBe(2);
  });

  test("retries a 503 service unavailable", async () => {
    const { fetch, count } = scriptedFetch([() => json({ code: "ServiceUnavailable" }, 503), () => json(BUDGET)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(count()).toBe(2);
  });

  test("retries a 504 twice and succeeds on the third attempt", async () => {
    const { fetch, count } = scriptedFetch([
      () => json({ code: "GatewayTimeout" }, 504),
      () => json({ code: "GatewayTimeout" }, 504),
      () => json(BUDGET),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(count()).toBe(3);
  });

  test("stops after maxRetries 504 attempts and throws ApiError", async () => {
    const { fetch, calls } = recordingFetch(() => json({ code: "GatewayTimeout" }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.tagsGet({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 500 internal server error", async () => {
    const { fetch, calls } = recordingFetch(() => json({ code: "InternalServerError" }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.tagsGet({ scope: SCOPE })).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404 not found", async () => {
    const { fetch, calls } = recordingFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });
});

describe("network failures and timeouts", () => {
  test("retries a network failure and then succeeds", async () => {
    const { fetch, count } = scriptedFetch([
      () => {
        throw new TypeError("connection reset");
      },
      () => json(BUDGET),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(count()).toBe(2);
  });

  test("rethrows the network error when retries are exhausted", async () => {
    const { fetch, calls } = recordingFetch(() => {
      throw new TypeError("socket hang up");
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.tagsGet({ scope: SCOPE })).rejects.toThrow("socket hang up");
    expect(calls).toHaveLength(2);
  });

  test("aborts a hanging request through the AbortController timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    await expect(client.tagsGet({ scope: SCOPE })).rejects.toThrow("aborted");
  });

  test("retries once after a timeout and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("the operation was aborted")));
        });
      }
      return Promise.resolve(json(BUDGET));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(attempts).toBe(2);
  });

  test("does not retry when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = recordingFetch((_call, _url, init) => {
      if (init?.signal?.aborted) {
        throw new Error("caller aborted");
      }
      return json(BUDGET);
    });
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" }, { signal: controller.signal })
    ).rejects.toThrow("caller aborted");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying when the caller aborts mid-flight", async () => {
    const controller = new AbortController();
    const { fetch, calls } = recordingFetch((_call, _url, init) => {
      if (init?.signal?.aborted) {
        throw new Error("aborted by caller");
      }
      setTimeout(() => controller.abort(), 1);
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")));
      });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.tagsGet({ scope: SCOPE }, { signal: controller.signal })).rejects.toThrow("aborted by caller");
    expect(calls).toHaveLength(1);
  });
});

describe("response edge cases", () => {
  test("resolves undefined for an empty 204 response", async () => {
    const { fetch, calls } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.budgetsDelete({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("resolves undefined for an empty 200 body", async () => {
    const { fetch } = recordingFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tagsGet({ scope: SCOPE })).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = recordingFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps the raw text body when an error response is malformed JSON", async () => {
    const { fetch } = recordingFetch(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.tagsGet({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("retries a truncated response body that fails to parse", async () => {
    const { fetch, count } = scriptedFetch([
      () => new Response('{"value": [', { status: 200 }),
      () => json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(count()).toBe(2);
  });
});

describe("OAuth single-flight refresh races", () => {
  test("collapses concurrent refreshes into one token request", async () => {
    const { fetch } = recordingFetch(() => json(TAGS));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.tagsGet({ scope: SCOPE }),
      client.operationsList(),
      client.budgetsList({ scope: SCOPE }),
      client.marketplacesList({ scope: SCOPE }),
      client.chargesListByScope({ scope: SCOPE }),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
  });

  test("refreshes again after the previous refresh settled", async () => {
    const { fetch } = recordingFetch(() => json(TAGS));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.tagsGet({ scope: SCOPE });
    await client.tagsGet({ scope: SCOPE });
    expect(refreshes).toBe(2);
  });

  test("shares a failed refresh between concurrent callers and retries it later", async () => {
    const { fetch } = recordingFetch(() => json(TAGS));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        if (refreshes === 1) {
          throw new Error("refresh rejected");
        }
        return "token-ok";
      },
    });
    const settled = await Promise.allSettled([
      client.tagsGet({ scope: SCOPE }),
      client.operationsList(),
      client.budgetsList({ scope: SCOPE }),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
    await expect(client.tagsGet({ scope: SCOPE })).resolves.toEqual(TAGS);
    expect(refreshes).toBe(2);
  });

  test("requests a fresh token for every retry attempt", async () => {
    const { fetch } = scriptedFetch([() => json({ code: "ServiceUnavailable" }, 503), () => json(TAGS)]);
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.tagsGet({ scope: SCOPE })).resolves.toEqual(TAGS);
    expect(refreshes).toBe(2);
  });
});

describe("stateful chaos mock server", () => {
  test("survives a flapping server (503, 429, then 200)", async () => {
    const statuses = [503, 429, 200];
    const { fetch, calls } = recordingFetch((call) => {
      const status = statuses[Math.min(call - 1, statuses.length - 1)] ?? 200;
      return status === 200 ? json(BUDGET) : json({ code: `status-${status}` }, status, { "Retry-After": "0.001" });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    expect(calls).toHaveLength(3);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/${SCOPE}/providers/Microsoft.Consumption/budgets/TestBudget`,
      `/${SCOPE}/providers/Microsoft.Consumption/budgets/TestBudget`,
      `/${SCOPE}/providers/Microsoft.Consumption/budgets/TestBudget`,
    ]);
  });

  test("serves concurrent callers from a flapping server without losing requests", async () => {
    let failures = 2;
    const { fetch } = recordingFetch(() => {
      if (failures > 0) {
        failures -= 1;
        return json({ code: "ServiceUnavailable" }, 503);
      }
      return json(TAGS);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const results = await Promise.all([
      client.tagsGet({ scope: SCOPE }),
      client.operationsList(),
      client.budgetsList({ scope: SCOPE }),
      client.chargesListByScope({ scope: SCOPE }),
    ]);
    expect(results).toHaveLength(4);
  });

  test("MCP tool reports a 503 exhaustion as an error result", async () => {
    const { fetch } = recordingFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("tags_get", { scope: SCOPE });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool succeeds after a transient 503", async () => {
    const { fetch, count } = scriptedFetch([() => json({ code: "ServiceUnavailable" }, 503), () => json(TAGS)]);
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("tags_get", { scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(TAGS);
    expect(count()).toBe(2);
  });

  test("MCP tool rejects invalid input without touching the network", async () => {
    const { fetch, calls } = recordingFetch(() => json(TAGS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tags_get", { scope: "" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP tool surfaces malformed JSON as an error result", async () => {
    const { fetch } = recordingFetch(() => new Response("{broken", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
