import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

describe("SDK endpoint manifest", () => {
  test("covers all 27 OpenAPI operations with operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(26);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: "/createPathway",
      operationId: "createPathway",
    });
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrganisms hits /listOrganisms and decodes the JSON payload", async () => {
    const organisms = [{ name: "Homo sapiens", id: "Hsa" }];
    const { fetch, calls } = mockFetch(() => json(organisms));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrganisms({ format: "json" });
    expect(result).toEqual(organisms);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://webservice.wikipathways.org/listOrganisms?format=json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("listPathways forwards the organism filter only when provided", async () => {
    const { fetch, calls } = mockFetch(() => json([{ path: "WP554" }]));
    const client = createClient({ fetch });
    await client.listPathways({ organism: "Homo sapiens" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/listPathways");
    expect(url.searchParams.get("organism")).toBe("Homo sapiens");
    expect(url.searchParams.has("format")).toBe(false);
  });

  test("findPathwaysByXref joins form/explode=false arrays with commas", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.findPathwaysByXref({ ids: ["P53", "BRCA1"], codes: ["L", "S"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("ids")).toBe("P53,BRCA1");
    expect(url.searchParams.get("codes")).toBe("L,S");
  });

  test("createPathway issues a POST with every required query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.createPathway({
      gpml: "<Pathway/>",
      auth: "token",
      username: "curator",
    });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/createPathway");
    expect(url.searchParams.get("gpml")).toBe("<Pathway/>");
    expect(url.searchParams.get("auth")).toBe("token");
    expect(url.searchParams.get("username")).toBe("curator");
  });

  test("getPathway encodes numeric revisions and pathway identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json("<Pathway/>"));
    const client = new OrchidClient({ fetch });
    const gpml = await client.getPathway({ pwId: "WP554", revision: 3 });
    expect(gpml).toBe("<Pathway/>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pwId")).toBe("WP554");
    expect(url.searchParams.get("revision")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["Hsa"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOrganisms()).resolves.toEqual(["Hsa"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPathwayInfo({ pwId: "WP554" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad auth" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCurationTags({ pwId: "WP554" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller supplied signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOrganisms({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and pins every URL to the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/listPathways")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://webservice.wikipathways.org" });
    const escaped = client.buildUrl("//evil.test/steal");
    expect(escaped.origin).toBe("https://webservice.wikipathways.org");
    expect(escaped.host).toBe("webservice.wikipathways.org");
    expect(client.buildUrl("/getPathway", { pwId: "WP554" }).href).toBe(
      "https://webservice.wikipathways.org/getPathway?pwId=WP554"
    );
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listOrganisms()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_organisms handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["Hsa"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_organisms");
    if (!tool) {
      throw new Error("list_organisms tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"Hsa\"]");
  });

  test("get_pathway handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_pathway", { pwId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_pathway", { pwId: "WP554" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });
});
