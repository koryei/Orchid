import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const WORKSPACE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", workspaceName: "ws" };
const WORKSPACES_BASE =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/";

describe("SSRF and origin override", () => {
  test("absolute path parameters cannot change the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.workspacesGet({ ...WORKSPACE_PARAMS, workspaceName: "https://evil.example/steal" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.startsWith(WORKSPACES_BASE)).toBe(true);
    expect(url.pathname).toContain("https%3A%2F%2F");
    expect(url.pathname).not.toContain("https://");
    expect(url.pathname).toEndWith("/workspaces/https%3A%2F%2Fevil.example%2Fsteal");
  });

  test("scheme overrides and credential-bearing base URLs are rejected", () => {
    for (const baseUrl of ["javascript:alert(1)", "file:///etc/passwd", "data:text/plain,hi", "ftp://evil.example"]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/providers/Microsoft.MachineLearningServices/operations")).toThrow(
        "Unsupported protocol"
      );
    }
    const withCredentials = new OrchidClient({ baseUrl: "https://user:pw@evil.example" });
    expect(() => withCredentials.buildUrl("/providers/Microsoft.MachineLearningServices/operations")).toThrow(
      "must not contain credentials"
    );
    const withFragment = new OrchidClient({ baseUrl: "https://management.azure.com#evil" });
    expect(() => withFragment.buildUrl("/providers/Microsoft.MachineLearningServices/operations")).toThrow(
      "must not contain a fragment"
    );
  });

  test("buildUrl refuses protocol-relative paths and dot segments", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example/x")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("/providers/../../evil")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/providers/./operations")).toThrow("Path traversal blocked");
  });
});

describe("path traversal in path parameters", () => {
  test("encoded dots and encoded slashes stay inside one segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = ["%2e%2e", "../../providers", "a/b", "..%2f..%2fproviders"];
    for (const value of hostile) {
      await client.workspacesGet({ ...WORKSPACE_PARAMS, workspaceName: value });
    }
    expect(calls).toHaveLength(hostile.length);
    for (const call of calls) {
      const pathname = new URL(call.url).pathname;
      expect(pathname.startsWith(WORKSPACES_BASE)).toBe(true);
      const tail = pathname.slice(WORKSPACES_BASE.length);
      expect(tail.length).toBeGreaterThan(0);
      expect(tail).not.toContain("/");
      expect(tail).not.toContain("\\");
      expect(tail).not.toBe(".");
      expect(tail).not.toBe("..");
    }
  });

  test("literal dot segments, backslashes and control characters are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const workspaceName of [".", "..", "a\\b", "ws\u0000"]) {
      await expect(client.workspacesGet({ ...WORKSPACE_PARAMS, workspaceName })).rejects.toThrow(
        "Invalid path parameter"
      );
    }
    await expect(client.workspacesGet({ ...WORKSPACE_PARAMS, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("prototype pollution", () => {
  test("a JSON body carrying __proto__ cannot pollute Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"eastus","__proto__":{"polluted":true}}');
    await client.workspacesCreateOrUpdate({ ...WORKSPACE_PARAMS, body });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(sent.location).toBe("eastus");
  });

  test("constructor.prototype payloads are stripped from nested bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"properties":{"constructor":{"prototype":{"polluted":true}}}}');
    await client.workspacesUpdate({ ...WORKSPACE_PARAMS, body });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(sent).not.toContain("prototype");
  });

  test("query parameter names that target the prototype are refused", () => {
    const client = createClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.MachineLearningServices/operations", query)).toThrow(
      "Unsafe query parameter name"
    );
  });

  test("MCP schemas reject prototype-polluting bodies", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const input = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg","workspaceName":"ws","body":{"__proto__":{"polluted":true}}}'
    );
    const result = await server.callTool("workspaces_create_or_update", input);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
