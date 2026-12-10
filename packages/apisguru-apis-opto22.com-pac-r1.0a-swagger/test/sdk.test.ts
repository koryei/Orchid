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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(55);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(55);
    expect(keys).toContain("GET /device");
    expect(keys).toContain("POST /device/strategy/tables/int64s/{tableName}/{index}/_string");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("readDeviceDetails hits /device and decodes the controller payload", async () => {
    const payload = { controllerType: "SNAP-PAC-R1", firmwareVersion: "R9.6", upTimeSeconds: 42 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://1.2.3.4/api/v1" });
    const result = await client.readDeviceDetails();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://1.2.3.4/api/v1/device");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends Basic auth built from the key id and key value", async () => {
    const { fetch, calls } = mockFetch(() => json({ strategyName: "Demo" }));
    const client = createClient({ fetch, keyId: "kid", keyValue: "secret" });
    await client.readStrategyDetails();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("kid:secret")}`);
  });

  test("encodes path parameters and forwards table range query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([1.5, 2.5]));
    const client = new OrchidClient({ fetch });
    const values = await client.readFloatTable("my table/1", { startIndex: 10, numElements: 3 });
    expect(values).toEqual([1.5, 2.5]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/device/strategy/tables/floats/my%20table%2F1");
    expect(url.searchParams.get("startIndex")).toBe("10");
    expect(url.searchParams.get("numElements")).toBe("3");
  });

  test("writeFloatTable POSTs a JSON body and only startIndex", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.writeFloatTable("ftable", [1.5, 2.5], { startIndex: 10, numElements: 2 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("[1.5,2.5]");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("startIndex")).toBe("10");
    expect(url.searchParams.get("numElements")).toBeNull();
  });

  test("writeAnalogOutputEu encodes the ioName and sends the value envelope", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.writeAnalogOutputEu("ao Temp", { value: 72.5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/device/strategy/ios/analogOutputs/ao%20Temp/eu");
    expect(calls[0]?.body).toBe(JSON.stringify({ value: 72.5 }));
  });

  test("readInt64TableElementAsString decodes a string envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "34359738367" }));
    const client = new OrchidClient({ fetch });
    const result = await client.readInt64TableElementAsString("i64table", 2);
    expect(result).toEqual({ value: "34359738367" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/v1/device/strategy/tables/int64s/i64table/2/_string"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.readDownTimerValue("t1")).resolves.toEqual({ value: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: -17, message: "busy" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.readStringVars().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: -17, message: "busy" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: -104, message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.readDeviceDetails()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.readInt32Vars()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.readDeviceDetails({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps protocol-relative paths on the base origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test/api" }).buildUrl("/device")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://example.test/api" }).buildUrl("//evil.test/device");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api//evil.test/device");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(55);
    expect(new Set(keys).size).toBe(55);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("read_device_details handler executes the SDK call", async () => {
    const payload = { controllerType: "SNAP-PAC-S2", upTimeSeconds: 7 };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "read_device_details");
    if (!tool) {
      throw new Error("read_device_details tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("write_float_var validates input and writes through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("write_float_var", { floatName: "f1", value: "nope" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("write_float_var", { floatName: "f1", value: 3.5 });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toBe(JSON.stringify({ value: 3.5 }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/device/strategy/vars/floats/f1");
  });

  test("read_analog_input_eu reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: -28, message: "gone" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("read_analog_input_eu", { ioName: "aiMissing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("read_float_table forwards range parameters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json([1, 2]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "read_float_table");
    if (!tool) {
      throw new Error("read_float_table tool missing");
    }
    await tool.handler({ tableName: "ft", startIndex: 5, numElements: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("startIndex")).toBe("5");
    expect(url.searchParams.get("numElements")).toBe("2");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(55);
  });
});
