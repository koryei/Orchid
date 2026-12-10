import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Registration,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const registration: Registration = {
  name: "projects/p/locations/global/registrations/example-com",
  domainName: "example.com",
  state: "ACTIVE",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /v1beta1/{location}/registrations:retrieveImportableDomains");
    expect(keys).toContain("DELETE /v1beta1/{name}");
    expect(keys).toContain("PATCH /v1beta1/{name}");
    expect(keys).toContain("POST /v1beta1/{resource}:setIamPolicy");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("domains."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRegistration hits the templated path and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(registration));
    const client = new OrchidClient({ fetch });
    const result = await client.getRegistration("projects/p/locations/global/registrations/example-com");
    expect(result).toEqual(registration);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://domains.googleapis.com/v1beta1/projects/p/locations/global/registrations/example-com"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRegistrations forwards pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ registrations: [registration], nextPageToken: "next" }));
    const client = createClient({ fetch });
    const page = await client.listRegistrations("projects/p/locations/global", { pageSize: 5, pageToken: "t" });
    expect(page.registrations).toHaveLength(1);
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/global/registrations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
  });

  test("patchRegistration sends a JSON body with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.patchRegistration(
      "projects/p/locations/global/registrations/example-com",
      { labels: { team: "domains" } },
      { updateMask: "labels" }
    );
    expect(op.done).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ labels: { team: "domains" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("labels");
  });

  test("registerDomain posts the request body to the custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/register", done: false }));
    const client = new OrchidClient({ fetch });
    await client.registerDomain("projects/p/locations/global", {
      registration: { domainName: "example.com" },
      yearlyPrice: { currencyCode: "USD", units: "12" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/global/registrations:register");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").yearlyPrice.units).toBe("12");
  });

  test("sends a bearer token, resolving a provider once across concurrent calls", async () => {
    let resolved = 0;
    const { fetch, calls } = mockFetch(() => json({ permissions: [] }));
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        resolved += 1;
        return "secret-token";
      },
    });
    await Promise.all([
      client.testIamPermissions("projects/p", { permissions: ["a"] }),
      client.testIamPermissions("projects/p", { permissions: ["b"] }),
    ]);
    expect(resolved).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ registrations: [registration] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRegistrations("projects/p/locations/global")).resolves.toEqual({
      registrations: [registration],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRegistration("projects/p/locations/global/registrations/x").catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteRegistration("projects/p/locations/global/registrations/x")).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchDomains("projects/p/locations/global", { query: "example" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getRegistration("projects/p/locations/global/registrations/x", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and missing path parameters", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    await expect(client.getRegistration("")).rejects.toThrow("Missing path parameter: name");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.getRegistration("projects/p/locations/global/registrations/x")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_registration handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(registration));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_registration");
    if (!tool) {
      throw new Error("get_registration tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/global/registrations/example-com" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").domainName).toBe("example.com");
  });

  test("list_registrations validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_registrations", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_registrations", { parent: "projects/p/locations/global" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});
