import { describe, expect, test } from "bun:test";
import {
  ACQUISITIONS_PATH,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AcquisitionList,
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

const ACQUISITIONS: AcquisitionList = {
  value: [
    {
      acquisitionid: "acq-1",
      blob: "pageblob.vhd",
      container: "container1",
      filePath: "C:\\ClusterStorage\\blob",
      filePathUnc: "\\\\server\\share",
      maximumblobsize: 1024,
      status: "Success",
      storageaccount: "sa1",
      susbcriptionid: "9ad61516-995c-4873-a21f-7e44904f0ed2",
    },
  ],
};

const TARGET = {
  subscriptionId: "9ad61516-995c-4873-a21f-7e44904f0ed2",
  location: "local",
};

const CONCRETE_PATH =
  "/subscriptions/9ad61516-995c-4873-a21f-7e44904f0ed2/providers/Microsoft.Storage.Admin" +
  "/locations/local/acquisitions";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${ACQUISITIONS_PATH}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("acquisitionsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.acquisitionsList(TARGET);
    expect(result).toEqual(ACQUISITIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("acquisitionsList interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITIONS));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.acquisitionsList({ ...TARGET, location: "local region" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/9ad61516-995c-4873-a21f-7e44904f0ed2/providers/Microsoft.Storage.Admin" +
        "/locations/local%20region/acquisitions"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.acquisitionsList(TARGET);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(ACQUISITIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.acquisitionsList(TARGET)).resolves.toEqual(ACQUISITIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.acquisitionsList(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.acquisitionsList(TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.acquisitionsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/acquisitions")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.acquisitionsList({ ...TARGET, location: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.acquisitionsList({ ...TARGET, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/acquisitions/{location}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITIONS));
    const client = new OrchidClient({ fetch });
    await expect(client.acquisitionsList(TARGET, { signal: undefined })).resolves.toEqual(
      ACQUISITIONS
    );
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.acquisitionsList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.acquisitionsList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${ACQUISITIONS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("acquisitions_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "acquisitions_list");
    if (!tool) {
      throw new Error("acquisitions_list tool missing");
    }
    const result = await tool.handler(TARGET);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACQUISITIONS));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("acquisitions_list", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("acquisitions_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(ACQUISITIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(1);
    expect(server.tools).toHaveLength(1);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("acquisitions_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACQUISITIONS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("acquisitions_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
