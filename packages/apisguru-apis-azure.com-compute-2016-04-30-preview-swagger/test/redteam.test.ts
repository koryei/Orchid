import { describe, expect, test } from "bun:test";
import { ComputeClient, type FetchLike } from "../src/client";
import { OAuthError, OAuthTokenManager } from "../src/oauth";
import { createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-redteam";
const TOKEN_URL = "https://login.example.test/oauth2/token";

function captureFetch(): { fetch: FetchLike; urls: string[]; headers: Headers[] } {
  const urls: string[] = [];
  const headers: Headers[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(String(input instanceof Request ? input.url : input));
    headers.push(new Headers(init?.headers));
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls, headers };
}

function tokenResponse(payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function thrown(promise: Promise<unknown>): Promise<Error> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason
  );
  if (!(error instanceof Error)) {
    throw new Error("expected the attack to be rejected with an Error");
  }
  return error;
}

describe("SSRF and origin override", () => {
  test("base URL with embedded credentials cannot retarget the request host", () => {
    const client = new ComputeClient({ baseUrl: "https://management.azure.com@evil.example" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/virtualMachines")).toThrow(
      "Credentials in base URL rejected"
    );
  });

  test("a full URL smuggled into a path parameter is refused before any network call", async () => {
    const harness = captureFetch();
    const client = new ComputeClient({ fetch: harness.fetch, token: "t" });
    const error = await thrown(
      client.request("VirtualMachines_List", {
        path: { subscriptionId: "https://evil.example/steal", resourceGroupName: RESOURCE_GROUP },
      })
    );
    expect(error.message).toBe("Path traversal segment rejected");
    expect(harness.urls).toHaveLength(0);
  });

  test("backslashes and control characters in the request path are refused", () => {
    const client = new ComputeClient();
    expect(() => client.buildUrl("/providers\\..\\secrets")).toThrow("Invalid character in request path");
    expect(() => client.buildUrl("/providers/\u0000")).toThrow("Invalid character in request path");
  });
});

describe("Path traversal", () => {
  test("dot segments, including double-encoded ones, are rejected", async () => {
    const client = new ComputeClient({ fetch: captureFetch().fetch });
    for (const imageName of ["..", "%2e%2e", "%252e%252e", ".", "%2E"]) {
      const error = await thrown(
        client.request("Images_Get", {
          path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, imageName },
        })
      );
      expect(error.message).toBe("Path traversal segment rejected");
    }
  });

  test("encoded slashes and backslashes cannot escape a path segment", async () => {
    const client = new ComputeClient({ fetch: captureFetch().fetch });
    for (const vmName of ["a%2Fb", "a%2fb", "..%2F..%2Fsecrets", "a%5Cb"]) {
      const error = await thrown(
        client.request("VirtualMachines_Get", {
          path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, vmName },
        })
      );
      expect(error.message).toBe("Path traversal segment rejected");
    }
  });
});

describe("Prototype pollution", () => {
  test("polluted query keys are refused and Object.prototype stays clean", () => {
    const client = new ComputeClient();
    for (const raw of ['{"__proto__":{"polluted":true}}', '{"constructor":{"prototype":{"polluted":true}}}']) {
      const query: Record<string, string> = JSON.parse(raw);
      expect(() => client.buildUrl("/providers", query)).toThrow("Forbidden query parameter");
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool bodies carrying __proto__ or constructor keys are rejected", async () => {
    const tools = createMcpTools(new ComputeClient({ fetch: captureFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machines_create_or_update");
    if (!tool) {
      throw new Error("virtual_machines_create_or_update tool missing");
    }
    for (const raw of ['{"__proto__":{"polluted":true}}', '{"constructor":{"prototype":{"polluted":true}}}']) {
      const body: unknown = JSON.parse(raw);
      const result = await tool.handler({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        vmName: "vm-1",
        body,
      });
      expect(result.isError).toBe(true);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("header names containing CRLF are refused before any network call", async () => {
    const harness = captureFetch();
    const client = new ComputeClient({
      fetch: harness.fetch,
      headers: { "X-Inject\r\nX-Evil": "1" },
      maxRetries: 0,
    });
    const error = await thrown(
      client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } })
    );
    expect(error.message).toBe("Invalid header name");
    expect(harness.urls).toHaveLength(0);
  });

  test("custom header values containing CRLF are refused", async () => {
    const harness = captureFetch();
    const client = new ComputeClient({
      fetch: harness.fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    const error = await thrown(
      client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } })
    );
    expect(error.message).toBe("Invalid CRLF sequence in header value");
    expect(harness.urls).toHaveLength(0);
  });
});

describe("ReDoS and oversized payloads", () => {
  test("oversized path and query strings are rejected quickly", async () => {
    const tools = createMcpTools(new ComputeClient({ fetch: captureFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "images_list");
    if (!tool) {
      throw new Error("images_list tool missing");
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ subscriptionId: "a".repeat(200_000) }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, $filter: "a".repeat(200_000) }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("deeply nested and oversized MCP bodies are rejected without overflowing the stack", async () => {
    const tools = createMcpTools(new ComputeClient({ fetch: captureFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_machines_create_or_update");
    if (!tool) {
      throw new Error("virtual_machines_create_or_update tool missing");
    }
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    const started = Date.now();
    const nested = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmName: "vm-1",
      body: deep,
    });
    const wide: unknown = JSON.parse(
      `{"items":[${Array.from({ length: 5000 }, () => "1").join(",")}]}`
    );
    const broad = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmName: "vm-1",
      body: wide,
    });
    expect(nested.isError).toBe(true);
    expect(broad.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("Token leakage and OAuth refresh races", () => {
  test("bearer tokens are redacted from surfaced network errors", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream auth failed for Bearer ${token}`);
    };
    const client = new ComputeClient({ fetch: fetchImpl, token, maxRetries: 0 });
    const error = await thrown(
      client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } })
    );
    expect(error.message).not.toContain(token);
    expect(error.message).toContain("[redacted]");
  });

  test("the Authorization header is the only place the token appears", async () => {
    const harness = captureFetch();
    const token = "another-secret-token";
    const client = new ComputeClient({ fetch: harness.fetch, token });
    await client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } });
    expect(harness.headers[0]?.get("Authorization")).toBe(`Bearer ${token}`);
    expect(harness.urls[0] ?? "").not.toContain(token);
  });

  test("a token endpoint returning a CRLF-laden token is refused without echoing it", async () => {
    const poisoned = "abc\r\nX-Injected: 1";
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: async () => tokenResponse({ access_token: poisoned, expires_in: 3600 }),
    });
    const error = await thrown(manager.getToken());
    expect(error instanceof OAuthError).toBe(true);
    expect(error.message).not.toContain("X-Injected");
    expect(manager.current).toBeNull();
  });

  test("invalidate during an in-flight refresh discards the stale token", async () => {
    let call = 0;
    const fetchImpl: FetchLike = async () => {
      call += 1;
      const current = call;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return tokenResponse({ access_token: `token-${current}`, expires_in: 3600 });
    };
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: fetchImpl,
    });
    const first = manager.getToken();
    manager.invalidate();
    const second = manager.getToken();
    expect(await first).toBe("token-1");
    expect(await second).toBe("token-2");
    expect(manager.current?.accessToken).toBe("token-2");
    expect(manager.refreshCount).toBe(2);
  });

  test("token endpoint URLs with embedded credentials are refused", () => {
    expect(
      () =>
        new OAuthTokenManager({
          tokenUrl: "https://user:pass@login.example.test/oauth2/token",
          clientId: "client-1",
          clientSecret: "shhh",
        })
    ).toThrow("must not embed credentials");
    expect(
      () =>
        new OAuthTokenManager({
          tokenUrl: "file:///etc/passwd",
          clientId: "client-1",
          clientSecret: "shhh",
        })
    ).toThrow("Unsupported token endpoint protocol");
  });
});
