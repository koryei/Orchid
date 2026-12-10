import { describe, expect, test } from "bun:test";
import {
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /getfullnameparsedmatch"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getFullNameParsedMatch sends license, firstname and lastname as query params", async () => {
    const payload = { Code: "Success", Credits: "100", Simkey: "LOVEADA" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getFullNameParsedMatch({
      license: "license-key",
      firstname: "Ada",
      lastname: "Lovelace",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getfullnameparsedmatch");
    expect(url.searchParams.get("license")).toBe("license-key");
    expect(url.searchParams.get("firstname")).toBe("Ada");
    expect(url.searchParams.get("lastname")).toBe("Lovelace");
  });

  test("falls back to the client license when the call passes an empty one", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "Success", Simkey: "SMITJOH" }));
    const client = createClient({ fetch, license: "client-license", baseUrl: "https://example.test/api/" });
    await client.getFullNameParsedMatch({ license: "", firstname: "John", lastname: "Smith" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/getfullnameparsedmatch");
    expect(url.searchParams.get("license")).toBe("client-license");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Code: "Success" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getFullNameParsedMatch({ license: "k", firstname: "A", lastname: "B" })
    ).resolves.toEqual({ Code: "Success" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getFullNameParsedMatch({ license: "k", firstname: "A", lastname: "B" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 invalid license errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getFullNameParsedMatch({ license: "bad", firstname: "A", lastname: "B" })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getFullNameParsedMatch({ license: "k", firstname: "A", lastname: "B" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.getFullNameParsedMatch(
        { license: "k", firstname: "A", lastname: "B" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/getfullnameparsedmatch")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /getfullnameparsedmatch"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_full_name_parsed_match handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "Success", Simkey: "DOEJOH" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_full_name_parsed_match");
    if (!tool) {
      throw new Error("get_full_name_parsed_match tool missing");
    }
    const result = await tool.handler({ license: "k", firstname: "John", lastname: "Doe" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Code":"Success","Simkey":"DOEJOH"}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("lastname")).toBe("Doe");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "invalid key" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_full_name_parsed_match", { license: "k", firstname: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_full_name_parsed_match", {
      license: "k",
      firstname: "A",
      lastname: "B",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools lists the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-interzoid.com-getfullnameparsedmatch-1.0.0-openapi");
  });
});
