import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

interface SpecDoc {
  paths: Record<string, Record<string, unknown>>;
}

function specEndpoints(): string[] {
  const specPath = path.join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-googleapis.com-appengine-v1-openapi.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [template, operations] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (operations[method]) {
        keys.push(`${method.toUpperCase()} ${template}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(expected.length).toBe(40);
    expect(actual).toEqual(expected);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("appengine."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("appsGet hits the templated path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "myapp", name: "apps/myapp" }));
    const client = new OrchidClient({ fetch });
    const result = await client.appsGet({
      appsId: "myapp",
      includeExtraData: "INCLUDE_EXTRA_DATA_NONE",
      key: "k",
    });
    expect(result).toEqual({ id: "myapp", name: "apps/myapp" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appengine.googleapis.com");
    expect(url.pathname).toBe("/v1/apps/myapp");
    expect(url.searchParams.get("includeExtraData")).toBe("INCLUDE_EXTRA_DATA_NONE");
    expect(url.searchParams.get("key")).toBe("k");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("appsCreate sends a JSON body with the right method and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apps/myapp", done: false }));
    const client = createClient({ fetch });
    await client.appsCreate({ id: "myapp", locationId: "us-central" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/apps");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "myapp", locationId: "us-central" });
  });

  test("versionsPatch resolves three path parameters and the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test" });
    await client.versionsPatch(
      { appsId: "myapp", servicesId: "default", versionsId: "v1", updateMask: "servingStatus" },
      { servingStatus: "STOPPED" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/apps/myapp/services/default/versions/v1");
    expect(url.searchParams.get("updateMask")).toBe("servingStatus");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("ingressRulesBatchUpdate keeps the colon verb in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ingressRules: [] }));
    const client = new OrchidClient({ fetch });
    await client.ingressRulesBatchUpdate({ appsId: "myapp" }, { ingressRules: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/apps/myapp/firewall/ingressRules:batchUpdate");
  });

  test("projectsLocationsApplicationsAuthorizedDomainsList resolves nested ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ domains: [] }));
    const client = new OrchidClient({ fetch });
    await client.projectsLocationsApplicationsAuthorizedDomainsList({
      projectsId: "p1",
      locationsId: "us-central",
      applicationsId: "a1",
      pageSize: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/locations/us-central/applications/a1/authorizedDomains");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("encodes path parameters and rejects traversal segments", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/v1/apps/{appsId}", { appsId: "a b" });
    expect(url.pathname).toBe("/v1/apps/a%20b");
    expect(() => client.buildUrl("/v1/apps/{appsId}", { appsId: "../secrets" })).toThrow(
      "Invalid path segment"
    );
    expect(() => client.buildUrl("/v1/apps/{appsId}", {})).toThrow("Missing path parameter");
  });

  test("rejects non-http protocols and cross-origin URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/apps")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("https://evil.test/v1/apps")).toThrow(
      "URL origin mismatch"
    );
    expect(() => new OrchidClient().buildUrl("//evil.test/v1/apps")).toThrow("URL origin mismatch");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesList({ appsId: "myapp" })).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList({ appsId: "myapp" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.appsGet({ appsId: "myapp" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.servicesList({ appsId: "myapp" })).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies for non-JSON error payloads", async () => {
    const { fetch } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.appsListRuntimes({ appsId: "myapp" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("boom");
    }
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.instancesList({ appsId: "a", servicesId: "s", versionsId: "v" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.servicesList({ appsId: "myapp" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("appengine_apps_services_get executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "default", name: "apps/myapp/services/default" })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "appengine_apps_services_get");
    if (!tool) {
      throw new Error("appengine_apps_services_get tool missing");
    }
    const result = await tool.handler({ appsId: "myapp", servicesId: "default" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"default","name":"apps/myapp/services/default"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/apps/myapp/services/default");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("appengine_apps_services_get", { appsId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("appengine_apps_services_get", {
      appsId: "myapp",
      servicesId: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(40);
    expect(server.name).toBe("apisguru-apis-googleapis.com-appengine-v1-openapi");
  });
});
