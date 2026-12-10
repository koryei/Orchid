import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ZipCodeInfo,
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

const SAMPLE: ZipCodeInfo = {
  ZipCode: "94105",
  Code: "94105",
  City: "San Francisco",
  State: "CA",
  Latitude: "37.7864",
  Longitude: "-122.3894",
  AreaSquareMiles: "1.16",
  Population: "26483",
  IncomePercent50k: "18.2",
  IncomePercent100k: "31.4",
  IncomePercent200k: "12.8",
  MarriedHouseholdPercent: "24.1",
  ElderlyHouseholdPercent: "7.3",
  FarmerHouseholdPercent: "0.1",
  Credits: "10",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /getzipcodeinfo"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getZipCodeInfo decodes the JSON payload and hits /getzipcodeinfo", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const info = await client.getZipCodeInfo({ zip: "94105", license: "lic-1" });
    expect(info).toEqual(SAMPLE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/getzipcodeinfo");
    expect(url.searchParams.get("zip")).toBe("94105");
    expect(url.searchParams.get("license")).toBe("lic-1");
  });

  test("falls back to the client-level license key and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch, license: "client-license", baseUrl: "https://example.test/api/" });
    await client.getZipCodeInfo({ zip: "10001" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/getzipcodeinfo");
    expect(url.searchParams.get("license")).toBe("client-license");
    expect(url.searchParams.get("zip")).toBe("10001");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getZipCodeInfo({ zip: "94105" })).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getZipCodeInfo({ zip: "94105" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 invalid license errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid license" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getZipCodeInfo({ zip: "94105" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("does not retry 404 unknown zip errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "zip not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    await expect(client.getZipCodeInfo({ zip: "00000" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getZipCodeInfo({ zip: "94105" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getZipCodeInfo({ zip: "94105" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/getzipcodeinfo")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch, headers: { "X-Bad": "a\r\nb" } });
    return expect(client.getZipCodeInfo({ zip: "94105" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /getzipcodeinfo"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ zip: "94105", unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ zip: "94105" }).success).toBe(true);
    }
  });

  test("get_zip_code_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_zip_code_info");
    if (!tool) {
      throw new Error("get_zip_code_info tool missing");
    }
    const result = await tool.handler({ zip: "94105" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE));
  });

  test("get_zip_code_info validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "invalid license" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_zip_code_info", { zip: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_zip_code_info", { zip: "94105" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
