import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, PAYLOAD_LIMITS, createMcpServer, createMcpTools, isBoundedJsonValue } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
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

const SUB = "00000000-0000-0000-0000-000000000000";

function toolNamed(name: string, client: OrchidClient) {
  const found = createMcpTools(client).find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`tool ${name} missing`);
  }
  return found;
}

describe("red-team: SSRF and origin override", () => {
  test("hostile path segments can never move the request off the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com", subscriptionId: SUB });
    const hostile = [
      "//evil.example",
      "https://evil.example",
      "@evil.example",
      "/\\evil.example",
      "..//..//evil.example",
      "management.azure.com@evil.example",
    ];
    for (const segment of hostile) {
      const url = client.buildUrl(`/subscriptions/${segment}/providers`);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });

  test("credential smuggling and non-HTTP base URLs are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/subscriptions")).toThrow(
      "Credentials in base URL"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });

  test("a hostile resource id keeps the request on the configured host", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "res" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.resourcesGetById({ resourceId: "//evil.example/steal" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments, encoded dot segments and backslashes are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const hostile = [
      "../../../subscriptions/other",
      "%2e%2e/%2e%2e/subscriptions",
      "%252e%252e%252f",
      "..%2f..%2f",
      "..\\..\\windows",
    ];
    for (const resourceGroupName of hostile) {
      await expect(client.resourceGroupsGet({ resourceGroupName })).rejects.toThrow("Path traversal blocked");
    }
    await expect(client.resourceGroupsGet({ resourceGroupName: "rg\u0000/../x" })).rejects.toThrow(
      "Invalid control character"
    );
    expect(calls).toHaveLength(0);
  });

  test("malformed percent-encoding is rejected instead of silently passed through", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.resourceGroupsGet({ resourceGroupName: "%zz" })).rejects.toThrow(
      "Malformed percent-encoding"
    );
    expect(calls).toHaveLength(0);
  });

  test("ordinary names and fully qualified resource ids still resolve", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.resourceGroupsGet({ resourceGroupName: "rg.with-dots_1" });
    await client.resourcesGetById({
      resourceId: `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/vnet1`,
    });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUB}/resourcegroups/rg.with-dots_1`);
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are rejected in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const protoPayload = JSON.parse('{"location":"eastus","__proto__":{"polluted":true}}');
    await expect(
      client.resourceGroupsCreateOrUpdate(protoPayload, { resourceGroupName: "rg" })
    ).rejects.toThrow("Unsafe object key: __proto__");
    const ctorPayload = JSON.parse('{"location":"eastus","constructor":{"prototype":{"polluted":true}}}');
    await expect(
      client.resourceGroupsCreateOrUpdate(ctorPayload, { resourceGroupName: "rg" })
    ).rejects.toThrow("Unsafe object key: constructor");
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("dangerous query parameter names are rejected", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions", { constructor: "x" })).toThrow("Unsafe query parameter");
    expect(() => client.buildUrl("/subscriptions", { __proto__: "x" })).not.toThrow();
  });

  test("MCP schemas reject prototype-shaped tool input", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("resource_groups_create_or_update", {
      resourceGroupName: "rg",
      resourceGroup: JSON.parse('{"location":"eastus","__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(isBoundedJsonValue(JSON.parse('{"a":{"b":[1,2,3]}}'))).toBe(true);
    expect(isBoundedJsonValue(JSON.parse('{"a":{"__proto__":{"x":1}}}'))).toBe(false);
    expect(isBoundedJsonValue(new Date())).toBe(false);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("CRLF in the bearer token and custom headers is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tokenClient = new OrchidClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid control character");

    const headerClient = new OrchidClient({ fetch, headers: { "X-Custom": "ok\r\nX-Injected: 1" } });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid control character");

    const nameClient = new OrchidClient({ fetch, headers: { "X-Bad\r\nX-Injected": "v" } });
    await expect(nameClient.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in path and query values is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.resourceGroupsGet({ resourceGroupName: "rg\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid control character"
    );
    expect(() => client.buildUrl("/subscriptions", { "$filter": "a\r\nb" })).toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject CRLF-bearing tag names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("tags_delete", { tagName: "env\r\nX-Injected: 1" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("deeply nested and oversized payloads are rejected by the MCP schemas", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));

    let deep: Record<string, unknown> = { leaf: true };
    for (let index = 0; index < PAYLOAD_LIMITS.maxNestingDepth + 10; index += 1) {
      deep = { nested: deep };
    }
    const deepResult = await server.callTool("deployments_create_or_update", {
      resourceGroupName: "rg",
      deploymentName: "dep",
      deployment: { properties: deep },
    });
    expect(deepResult.isError).toBe(true);

    const wide: Record<string, string> = {};
    for (let index = 0; index < PAYLOAD_LIMITS.maxObjectKeys + 10; index += 1) {
      wide[`k${index}`] = "v";
    }
    const wideResult = await server.callTool("deployments_create_or_update", {
      resourceGroupName: "rg",
      deploymentName: "dep",
      deployment: { properties: wide },
    });
    expect(wideResult.isError).toBe(true);

    const longResult = await server.callTool("resource_groups_get", {
      resourceGroupName: "a".repeat(PAYLOAD_LIMITS.maxStringLength + 1),
    });
    expect(longResult.isError).toBe(true);
  });

  test("adversarial backtracking input is rejected in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "resources_list");
    if (!tool) {
      throw new Error("resources_list tool missing");
    }
    const adversarial = `${"a".repeat(4096)}${"!".repeat(64)}`;
    const start = performance.now();
    const result = tool.inputSchema.safeParse({ filter: adversarial, apiVersion: "2019-03-01" });
    const elapsed = performance.now() - start;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(500);
  });

  test("oversized response text is clamped in MCP results", async () => {
    const huge = "x".repeat(PAYLOAD_LIMITS.maxTextLength * 2);
    const { fetch } = mockFetch(() => json({ value: huge }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("tags_list", {});
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "";
    expect(text.length).toBeLessThanOrEqual(PAYLOAD_LIMITS.maxTextLength + "[truncated]".length);
    expect(text.endsWith("[truncated]")).toBe(true);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("the bearer token is redacted from thrown network errors", async () => {
    const token = "super-secret-token-value";
    const leakyFetch: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: leakyFetch, token, maxRetries: 0 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("the token never appears in the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const token = "another-secret-token";
    const client = new OrchidClient({ fetch, token, subscriptionId: SUB });
    await client.tagsList();
    expect(calls[0]?.url).not.toContain(token);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${token}`);
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `tok-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, tokenProvider: provider });
    await Promise.all([client.tagsList(), client.operationsList(), client.resourceGroupsList()]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer tok-1")).toBe(true);
  });

  test("a failed refresh does not poison later requests", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "tok-ok";
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, tokenProvider: provider });
    await expect(client.tagsList()).rejects.toThrow("refresh failed");
    await client.tagsList();
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-ok");
  });

  test("MCP error results never echo the bearer token", async () => {
    const token = "mcp-secret-token";
    const leakyFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const tool = toolNamed("tags_list", new OrchidClient({ fetch: leakyFetch, token, maxRetries: 0, subscriptionId: SUB }));
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(token);
  });

  test("API errors still surface status and parsed body", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ message: "unauthorized" });
    }
  });
});
