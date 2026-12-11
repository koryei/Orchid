/**
 * Hostile red-team exploit regression suite.
 *
 * Every test injects a real attack payload and asserts that the SDK or MCP
 * server REFUSES or neutralises it: SSRF/origin override, path traversal,
 * prototype pollution, CRLF header injection, ReDoS/oversized/deep-nesting
 * denial of service, and auth-token leakage plus concurrent refresh races.
 * Payloads are built with `JSON.parse` or `as unknown as T` so no suppression
 * directive is needed.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MAX_JSON_DEPTH, assertSafeJson } from "../src/guard";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { type ChaosServer, ok, startChaosServer } from "./helpers/mock-server";

const OPS = "/providers/Microsoft.Compute/operations";
const VM_GET =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}";

let server: ChaosServer | null = null;

function mock(): ChaosServer {
  server = startChaosServer([ok({ value: [] })]);
  return server;
}

afterEach(() => {
  server?.stop();
  server = null;
});

function recordingFetch(): { fetch: FetchLike; urls: string[]; bodies: string[] } {
  const urls: string[] = [];
  const bodies: string[] = [];
  const fetch: FetchLike = async (input, init) => {
    urls.push(String(input));
    bodies.push(typeof init?.body === "string" ? init.body : "");
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch, urls, bodies };
}

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and backslash origin overrides", () => {
    const client = new OrchidClient();
    for (const attack of [
      "https://evil.test/steal",
      "http://169.254.169.254/latest/meta-data",
      "//evil.test/steal",
      "file:///etc/passwd",
    ]) {
      expect(() => client.buildUrl(attack)).toThrow();
    }
    const backslash = client.buildUrl("/\\evil.test/steal");
    expect(backslash.origin).toBe("https://management.azure.com");
  });

  test("refuses a baseUrl with a disallowed protocol", () => {
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl(OPS)).toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPS)).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses dot segments, encoded dots and encoded slashes", async () => {
    const client = new OrchidClient({ fetch: recordingFetch().fetch, maxRetries: 0 });
    const attacks = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2fadmin", "a/../../b", "..\\..\\windows", "%252e%252e%252fx"];
    for (const attack of attacks) {
      await expect(client.requestOperation("GET", VM_GET, { subscriptionId: attack, resourceGroupName: "rg", vmName: "vm" })).rejects.toThrow(
        "Path traversal blocked"
      );
    }
  });

  test("a benign name is still encoded, never traversed", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch });
    await client.requestOperation("GET", VM_GET, { subscriptionId: "sub", resourceGroupName: "rg-1", vmName: "vm 1" });
    const url = new URL(recorder.urls[0] ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm%201"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ / constructor.prototype in a JSON body", () => {
    const polluted = JSON.parse('{"a":{"__proto__":{"isAdmin":true}}}') as unknown;
    expect(() => assertSafeJson(polluted)).toThrow("Forbidden key: __proto__");
    const nested = JSON.parse('{"constructor":{"prototype":{"polluted":1}}}') as unknown;
    expect(() => assertSafeJson(nested)).toThrow("Forbidden key: constructor");
  });

  test("requestOperation blocks a polluting body before any network call", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    await expect(client.requestOperation("PUT", VM_GET, { subscriptionId: "s", resourceGroupName: "rg", vmName: "v" }, { body })).rejects.toThrow(
      "Forbidden key"
    );
    expect(recorder.urls).toHaveLength(0);
  });

  test("refuses polluting query parameter names", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl(OPS, { ...query, constructor: "y" })).toThrow("Forbidden query parameter");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in auth and custom headers", async () => {
    const recorder = recordingFetch();
    await expect(
      new OrchidClient({ fetch: recorder.fetch, accessToken: "tok\r\nX-Injected: 1", maxRetries: 0 }).requestOperation("GET", OPS)
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new OrchidClient({
        fetch: recorder.fetch,
        headers: { "X-Custom": "ok\nSet-Cookie: session=stolen" },
        maxRetries: 0,
      }).requestOperation("GET", OPS)
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(recorder.urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deep-nesting denial of service", () => {
  test("a deeply nested body is refused without a stack overflow", () => {
    const depth = 5000;
    const deep = JSON.parse("[".repeat(depth) + "]".repeat(depth)) as unknown;
    expect(() => assertSafeJson(deep)).toThrow("Payload nesting too deep");
    let okDepth: unknown = 1;
    for (let i = 0; i < MAX_JSON_DEPTH - 1; i += 1) {
      okDepth = { child: okDepth };
    }
    expect(() => assertSafeJson(okDepth)).not.toThrow();
  });

  test("MCP path parameters are bounded and traversal-free", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) {
      throw new Error("VirtualMachines_Get tool missing");
    }
    const oversized = "a".repeat(5000);
    expect(tool.inputSchema.safeParse({ subscriptionId: oversized, resourceGroupName: "rg", vmName: "vm" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "../../etc", resourceGroupName: "rg", vmName: "vm" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", vmName: "vm" }).success).toBe(true);
  });

  test("MCP query values are bounded and polluting keys are rejected", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) {
      throw new Error("VirtualMachines_Get tool missing");
    }
    const base = { subscriptionId: "s", resourceGroupName: "rg", vmName: "vm" };
    expect(tool.inputSchema.safeParse({ ...base, query: { $filter: "x".repeat(4096) } }).success).toBe(false);
    const proto = JSON.parse('{"query":{"__proto__":"x"}}') as Record<string, unknown>;
    expect(tool.inputSchema.safeParse({ ...base, ...proto }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, apiVersion: "2018-10-01/../../evil" }).success).toBe(false);
  });

  test("MCP handler returns an error result instead of throwing on hostile input", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) {
      throw new Error("VirtualMachines_Get tool missing");
    }
    const result = await tool.handler({ subscriptionId: "..%2f..%2fadmin", resourceGroupName: "rg", vmName: "vm" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const secret = "super-secret-token-value";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected credential ${secret}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: secret, maxRetries: 0 });
    const error = await client.requestOperation("GET", OPS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("MCP error results never echo the token", async () => {
    const secret = "leaky-token-value-123";
    const failing: FetchLike = async () => {
      throw new Error(`refresh failed for ${secret}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, accessToken: secret, maxRetries: 0 }), [secret]);
    const result = await server.callTool("virtual_machines_list_all", { subscriptionId: "sub" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("concurrent OAuth refresh happens exactly once under a race", async () => {
    const target = mock();
    target.tokenLatencyMs = 25;
    let refreshes = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `rotated-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 20 }, () => client.requestOperation("GET", OPS)));
    expect(refreshes).toBe(1);
    expect(new Set(target.hits.map((hit) => hit.authorization))).toEqual(new Set(["Bearer rotated-1"]));
  });

  test("a rejected refresh is not cached, so the next caller retries it", async () => {
    const target = mock();
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: target.baseUrl,
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh denied");
        }
        return "recovered";
      },
    });
    await expect(client.requestOperation("GET", OPS)).rejects.toThrow("refresh denied");
    await client.requestOperation("GET", OPS);
    expect(attempts).toBe(2);
    expect(target.hits[0]?.authorization).toBe("Bearer recovered");
  });
});
