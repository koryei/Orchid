import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/servers/server-1/tdeCertificates";

function baseParams(): {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  body: { properties: { privateBlob: string; certPassword: string } };
} {
  return {
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serverName: "server-1",
    body: { properties: { privateBlob: "QkFTRTY0", certPassword: "pw" } },
  };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/tdeCertificates`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("TdeCertificates_Create");
  });
});

describe("OrchidClient", () => {
  test("createTdeCertificate posts to the management endpoint with api-version and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cert", type: "Microsoft.Sql/servers/tdeCertificates" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.createTdeCertificate(baseParams());

    expect(result?.name).toBe("cert");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PATH);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(baseParams().body);
  });

  test("createTdeCertificate accepts a per-call apiVersion override and a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    const result = await client.createTdeCertificate({ ...baseParams(), apiVersion: "2017-10-01-preview" });

    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/root${PATH}`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("path parameters are URI encoded", () => {
    const client = new OrchidClient();
    const path = client.tdeCertificatesPath({
      subscriptionId: "sub/1",
      resourceGroupName: "rg 1",
      serverName: "srv?1",
    });
    expect(path).toContain("/subscriptions/sub%2F1/");
    expect(path).toContain("/resourceGroups/rg%201/");
    expect(path).toContain("/servers/srv%3F1/tdeCertificates");
  });

  test("empty required path parameters are rejected", () => {
    const client = new OrchidClient();
    expect(() =>
      client.tdeCertificatesPath({ subscriptionId: "", resourceGroupName: "rg", serverName: "srv" })
    ).toThrow("Missing required path parameter: subscriptionId");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "cert" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createTdeCertificate(baseParams())).resolves.toEqual({ name: "cert" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createTdeCertificate(baseParams()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createTdeCertificate(baseParams())).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createTdeCertificate(baseParams())).rejects.toThrow("Malformed JSON response");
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
      client.createTdeCertificate(baseParams(), { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.createTdeCertificate(baseParams())).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/tdeCertificates`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tde_certificates_create handler executes the SDK call over mock HTTP", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cert" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tde_certificates_create");
    if (!tool) {
      throw new Error("tde_certificates_create tool missing");
    }
    const result = await tool.handler(baseParams());
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "cert" }));
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PATH);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalid = await server.callTool("tde_certificates_create", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("tde_certificates_create", baseParams());
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("tde_certificates_create");
  });
});
