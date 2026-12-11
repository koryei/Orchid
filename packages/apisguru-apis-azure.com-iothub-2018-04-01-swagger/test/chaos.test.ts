import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { TokenProvider } from "../src/security";
import { MockHub, jsonStep, script, withHub, type Behaviour } from "./mock-hub";

const HUB = "IotHubResource_Get";
const PATH = { subscriptionId: "sub-1", resourceGroupName: "rg", resourceName: "hub" };
const jobs = "IotHubResource_ListJobs";
const jobsPath = { subscriptionId: "sub-1", resourceGroupName: "rg", resourceName: "hub" };

function clientFor(hub: MockHub, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: hub.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 500,
    ...extra,
  });
}

describe("chaos: rate limiting and Retry-After", () => {
  test("429 with a fractional Retry-After is slept before the retry succeeds", async () => {
    await withHub(
      script([
        jsonStep(429, { message: "slow down" }, { "Retry-After": "0.05" }),
        jsonStep(200, { value: [] }),
      ]),
      async (hub) => {
        const started = Date.now();
        const result = await clientFor(hub).call(jobs, { path: jobsPath });
        expect(result).toEqual({ value: [] });
        expect(hub.hits).toBe(2);
        expect(Date.now() - started).toBeGreaterThanOrEqual(40);
      }
    );
  });

  test("429 with a non numeric Retry-After falls back to linear backoff", async () => {
    await withHub(
      script([
        jsonStep(429, { message: "later" }, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }),
        jsonStep(200, { value: [1] }),
      ]),
      async (hub) => {
        await expect(clientFor(hub, { baseDelayMs: 2 }).call(jobs, { path: jobsPath })).resolves.toEqual({ value: [1] });
        expect(hub.hits).toBe(2);
      }
    );
  });

  test("429 retries are bounded and surface the last ApiError", async () => {
    await withHub(script([jsonStep(429, { message: "quota" }, { "Retry-After": "0.01" })]), async (hub) => {
      const error = await clientFor(hub, { maxRetries: 1 })
        .call(jobs, { path: jobsPath })
        .catch((caught: unknown) => caught);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ message: "quota" });
      }
      expect(hub.hits).toBe(2);
    });
  });

  test("a huge Retry-After is capped so a hostile header cannot stall the client", async () => {
    await withHub(
      script([jsonStep(429, { message: "forever" }, { "Retry-After": "86400" }), jsonStep(200, { ok: true })]),
      async (hub) => {
        const started = Date.now();
        const result = await clientFor(hub, { maxRetries: 1 }).call(HUB, { path: PATH });
        expect(result).toEqual({ ok: true });
        expect(Date.now() - started).toBeLessThan(4000);
      }
    );
  }, 8000);
});

describe("chaos: transient outages", () => {
  test("502 then 503 then 504 then success retries through the whole outage", async () => {
    await withHub(
      script([
        jsonStep(502, { message: "bad gateway" }),
        jsonStep(503, { message: "unavailable" }),
        jsonStep(504, { message: "gateway timeout" }),
        jsonStep(200, { name: "hub" }),
      ]),
      async (hub) => {
        const result = await clientFor(hub, { maxRetries: 3 }).call(HUB, { path: PATH });
        expect(result).toEqual({ name: "hub" });
        expect(hub.hits).toBe(4);
      }
    );
  });

  test("504 exhausted keeps the status and the parsed error body", async () => {
    await withHub(script([jsonStep(504, { code: "Timeout" })]), async (hub) => {
      const error = await clientFor(hub, { maxRetries: 0 })
        .call(HUB, { path: PATH })
        .catch((caught: unknown) => caught);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(504);
        expect(error.body).toEqual({ code: "Timeout" });
      }
      expect(hub.hits).toBe(1);
    });
  });

  test("a network failure is retried and then succeeds", async () => {
    let calls = 0;
    const flaky: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("ECONNRESET");
      }
      return new Response(JSON.stringify({ recovered: true }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: flaky, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call(HUB, { path: PATH })).resolves.toEqual({ recovered: true });
    expect(calls).toBe(2);
  });

  test("a persistent network failure surfaces the redacted message", async () => {
    const broken: FetchLike = async () => {
      throw new Error("socket hang up Bearer secret-token-value");
    };
    const client = new OrchidClient({ fetch: broken, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call(HUB, { path: PATH }).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("socket hang up");
      expect(error.message).not.toContain("secret-token-value");
    }
  });

  test("non retryable 4xx responses are not retried", async () => {
    await withHub(script([jsonStep(404, { message: "missing" })]), async (hub) => {
      await expect(clientFor(hub).call(HUB, { path: PATH })).rejects.toThrow("HTTP 404");
      expect(hub.hits).toBe(1);
    });
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the per-attempt timeout", async () => {
    await withHub(
      async () => {
        await Bun.sleep(300);
        return new Response("{}", { status: 200 });
      },
      async (hub) => {
        const error = await clientFor(hub, { timeoutMs: 25, maxRetries: 0 })
          .call(HUB, { path: PATH })
          .catch((caught: unknown) => caught);
        expect(error instanceof Error).toBe(true);
        expect(error instanceof ApiError).toBe(false);
      }
    );
  });

  test("a caller abort cancels the request and is never retried", async () => {
    const controller = new AbortController();
    await withHub(
      async () => {
        await Bun.sleep(300);
        return new Response("{}", { status: 200 });
      },
      async (hub) => {
        const pending = clientFor(hub, { maxRetries: 3, timeoutMs: 2000 })
          .call(HUB, { path: PATH, signal: controller.signal })
          .catch((caught: unknown) => caught);
        await Bun.sleep(20);
        controller.abort();
        const error = await pending;
        expect(error instanceof Error).toBe(true);
        expect(hub.hits).toBe(1);
      }
    );
  });

  test("an already aborted signal short circuits before the first request", async () => {
    const controller = new AbortController();
    controller.abort();
    await withHub(script([jsonStep(200, {})]), async (hub) => {
      const error = await clientFor(hub)
        .call(HUB, { path: PATH, signal: controller.signal })
        .catch((caught: unknown) => caught);
      expect(error instanceof Error).toBe(true);
      expect(hub.hits).toBe(0);
    });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 raises a Malformed JSON ApiError", async () => {
    await withHub(script([{ status: 200, body: "{\"truncated\":" }]), async (hub) => {
      const error = await clientFor(hub).call(HUB, { path: PATH }).catch((caught: unknown) => caught);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.message).toBe("Malformed JSON response");
      }
    });
  });

  test("malformed JSON on an error status keeps the raw text as the body", async () => {
    await withHub(script([{ status: 500, body: "<html>boom" }]), async (hub) => {
      const error = await clientFor(hub, { maxRetries: 0 })
        .call(HUB, { path: PATH })
        .catch((caught: unknown) => caught);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(500);
        expect(error.body).toBe("<html>boom");
      }
    });
  });

  test("an empty 204 resolves to undefined", async () => {
    await withHub(script([{ status: 204 }]), async (hub) => {
      const result = await clientFor(hub).call("Certificates_Delete", {
        path: { ...PATH, certificateName: "cert" },
      });
      expect(result).toBeUndefined();
      expect(hub.hits).toBe(1);
    });
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    await withHub(script([{ status: 200, body: "" }]), async (hub) => {
      await expect(clientFor(hub).call(HUB, { path: PATH })).resolves.toBeUndefined();
    });
  });

  test("a truncated stream body is reported instead of leaking a partial object", async () => {
    const truncated: Behaviour = () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("{\"value\":[1,2"));
          controller.error(new Error("stream truncated"));
        },
      });
      return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
    };
    await withHub(truncated, async (hub) => {
      const error = await clientFor(hub, { maxRetries: 0 })
        .call(HUB, { path: PATH })
        .catch((caught: unknown) => caught);
      expect(error instanceof Error).toBe(true);
    });
  });
});

describe("chaos: stateful sequencing", () => {
  test("each retry replays the same method, URL and body", async () => {
    const seen: string[] = [];
    const behaviour: Behaviour = async (request, hit) => {
      const body = await request.text();
      seen.push(`${request.method} ${new URL(request.url).pathname} ${body}`);
      return hit < 3 ? new Response("{}", { status: 503 }) : new Response("{\"ok\":true}", { status: 200 });
    };
    await withHub(behaviour, async (hub) => {
      const result = await clientFor(hub).call("Certificates_Verify", {
        path: { ...PATH, certificateName: "c" },
        body: { certificate: "leaf" },
      });
      expect(result).toEqual({ ok: true });
      expect(seen).toHaveLength(3);
      expect(new Set(seen).size).toBe(1);
      expect(seen[0]?.startsWith("POST ")).toBe(true);
      expect(seen[0]?.endsWith("{\"certificate\":\"leaf\"}")).toBe(true);
    });
  });

  test("concurrent calls to different operations stay isolated", async () => {
    const behaviour: Behaviour = (request) => {
      const path = new URL(request.url).pathname;
      return new Response(JSON.stringify({ path }), { status: 200 });
    };
    await withHub(behaviour, async (hub) => {
      const client = clientFor(hub);
      const [a, b, c] = await Promise.all([
        client.call(HUB, { path: PATH }),
        client.call(jobs, { path: jobsPath }),
        client.call("Operations_List"),
      ]);
      expect(a).toEqual({ path: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub" });
      expect(b).toEqual({ path: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub/jobs" });
      expect(c).toEqual({ path: "/providers/Microsoft.Devices/operations" });
      expect(hub.hits).toBe(3);
    });
  });
});

describe("chaos: OAuth refresh races", () => {
  test("40 concurrent callers share a single in-flight refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await Bun.sleep(10);
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 40 }, () => provider.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("a failed refresh is shared by all waiters and the next get retries", async () => {
    let attempts = 0;
    const provider = new TokenProvider(async () => {
      attempts += 1;
      await Bun.sleep(5);
      if (attempts === 1) {
        throw new Error("refresh exploded");
      }
      return "recovered-token";
    });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => provider.get().catch((caught: unknown) => caught))
    );
    expect(attempts).toBe(1);
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
    await expect(provider.get()).resolves.toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("invalidate forces exactly one refresh for the following stampede", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    expect(await provider.get()).toBe("token-1");
    expect(await provider.get()).toBe("token-1");
    provider.invalidate();
    const burst = await Promise.all(Array.from({ length: 20 }, () => provider.get()));
    expect(refreshes).toBe(2);
    expect(new Set(burst)).toEqual(new Set(["token-2"]));
  });

  test("a cached token is reused without another refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      return "shared-token";
    });
    const [first, second] = await Promise.all([provider.get(), provider.get()]);
    expect(first).toBe("shared-token");
    expect(second).toBe("shared-token");
    expect(refreshes).toBe(1);
  });
});

describe("chaos: MCP tool edge cases", () => {
  test("a 429 exhaustion becomes a tool error carrying the status", async () => {
    await withHub(script([jsonStep(429, { message: "quota" }, { "Retry-After": "0.01" })]), async (hub) => {
      const server = createMcpServer(clientFor(hub, { maxRetries: 1 }));
      const result = await server.callTool("iot_hub_resource_get", PATH);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    });
  });

  test("an empty 204 is reported as null text, not as an error", async () => {
    await withHub(script([{ status: 204 }]), async (hub) => {
      const server = createMcpServer(clientFor(hub));
      const result = await server.callTool("certificates_delete", { ...PATH, certificateName: "cert" });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    });
  });

  test("malformed JSON is surfaced as an error result", async () => {
    await withHub(script([{ status: 200, body: "{oops" }]), async (hub) => {
      const server = createMcpServer(clientFor(hub));
      const result = await server.callTool("iot_hub_resource_get", PATH);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Malformed JSON response");
    });
  });

  test("path parameters with CRLF are rejected by the schema before any request", async () => {
    await withHub(script([jsonStep(200, {})]), async (hub) => {
      const server = createMcpServer(clientFor(hub));
      const result = await server.callTool("iot_hub_resource_get", { ...PATH, resourceName: "hub\r\nX: 1" });
      expect(result.isError).toBe(true);
      expect(hub.hits).toBe(0);
    });
  });

  test("a timeout inside a tool call is reported as an error result", async () => {
    await withHub(
      async () => {
        await Bun.sleep(250);
        return new Response("{}", { status: 200 });
      },
      async (hub) => {
        const server = createMcpServer(clientFor(hub, { timeoutMs: 20, maxRetries: 0 }));
        const result = await server.callTool("operations_list", {});
        expect(result.isError).toBe(true);
      }
    );
  });
});
