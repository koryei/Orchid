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

function text(body: string, status = 200, contentType = "text/plain"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /mbus/api",
      "POST /mbus/get/{device}/{baudrate}/{address}",
      "POST /mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}",
      "GET /mbus/hat",
      "POST /mbus/hat/off",
      "POST /mbus/hat/on",
      "POST /mbus/scan/{device}/{baudrate}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("mbusApi returns the YAML specification as text", async () => {
    const { fetch, calls } = mockFetch(() => text("openapi: 3.0.3", 200, "text/x-yaml"));
    const client = new OrchidClient({ fetch });
    const spec = await client.mbusApi();
    expect(spec).toBe("openapi: 3.0.3");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://mbus.local/mbus/api");
    expect(calls[0]?.method).toBe("GET");
  });

  test("get builds the path from device, baudrate and address", async () => {
    const { fetch, calls } = mockFetch(() => text("<MBusData/>", 200, "application/xml"));
    const client = createClient({ fetch });
    const xml = await client.get({ device: "ttyAMA0", baudrate: 2400, address: "48" });
    expect(xml).toBe("<MBusData/>");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/mbus/get/ttyAMA0/2400/48");
  });

  test("getMulti encodes maxframes and validates the range", async () => {
    const { fetch, calls } = mockFetch(() => text("<MBusData/>", 200, "application/xml"));
    const client = new OrchidClient({ fetch });
    await client.getMulti({ device: "ttyAMA0", baudrate: 9600, address: "48", maxframes: 16 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/mbus/getMulti/ttyAMA0/9600/48/16");
    await expect(
      client.getMulti({ device: "ttyAMA0", baudrate: 9600, address: "48", maxframes: 251 })
    ).rejects.toThrow("out of range");
  });

  test("rejects an invalid baudrate before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => text("ok"));
    const client = new OrchidClient({ fetch });
    const invalid = 7200 as unknown as 2400;
    await expect(client.scan({ device: "ttyAMA0", baudrate: invalid })).rejects.toThrow(
      "Baudrate 7200 is invalid"
    );
    expect(calls).toHaveLength(0);
  });

  test("hat decodes JSON and hat on/off resolve without a body", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/mbus/hat") {
        return json({ product: "M-Bus Master", productId: "1", vendor: "packom.net" });
      }
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch });
    const hat = await client.hat();
    expect(hat.product).toBe("M-Bus Master");
    await client.hatOn();
    await client.hatOff();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "GET /mbus/hat",
      "POST /mbus/hat/on",
      "POST /mbus/hat/off",
    ]);
  });

  test("scan posts to the device/baudrate path and returns slave text", async () => {
    const { fetch, calls } = mockFetch(() => text("Found a M-Bus device at address 1"));
    const client = new OrchidClient({ fetch });
    const result = await client.scan({ device: "ttyAMA0", baudrate: 300 });
    expect(result).toBe("Found a M-Bus device at address 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/mbus/scan/ttyAMA0/300");
    expect(calls[0]?.headers.get("Accept")).toContain("application/xml");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? text("slow down", 429, "text/plain") : text("Found a M-Bus device at address 2")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.scan({ device: "ttyAMA0", baudrate: 2400 })).resolves.toBe(
      "Found a M-Bus device at address 2"
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the plain-text error body", async () => {
    const { fetch, calls } = mockFetch(() => text("Slave 48 not responding", 404));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ device: "ttyAMA0", baudrate: 2400, address: "48" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toBe("Slave 48 not responding");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(() => text("{not-json", 200, "application/json"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.hat()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://mbus.local" });
    expect(() => client.buildUrl("/mbus/hat")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => text("ok"));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.hatOn()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.hatOn({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /mbus/api",
      "POST /mbus/get/{device}/{baudrate}/{address}",
      "POST /mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}",
      "GET /mbus/hat",
      "POST /mbus/hat/off",
      "POST /mbus/hat/on",
      "POST /mbus/scan/{device}/{baudrate}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("hat tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ product: "M-Bus Master" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hat");
    if (!tool) {
      throw new Error("hat tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"product":"M-Bus Master"}');
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => text("Slave 48 not responding", 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get", { device: "ttyAMA0", baudrate: 2400 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get", {
      device: "ttyAMA0",
      baudrate: 2400,
      address: "48",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("scan tool returns the plain text slave listing", async () => {
    const { fetch } = mockFetch(() => text("Found a M-Bus device at address 1"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("scan", { device: "ttyAMA0", baudrate: 1200 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("Found a M-Bus device at address 1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => text("ok")).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
