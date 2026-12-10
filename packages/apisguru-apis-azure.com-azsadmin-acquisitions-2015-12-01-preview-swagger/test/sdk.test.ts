import { describe, expect, test } from "bun:test";
import {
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

const ACQUISITIONS_PATH =
  "/subscriptions/sub-1/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1/acquisitions";

const ACQUISITION_LIST: AcquisitionList = [
  {
    id: "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1/acquisitions/acq-1",
    location: "local",
    name: "acq-1",
    properties: {
      acquisitionid: "acq-1",
      blob: "blob-1",
      container: "container-1",
      filePath: "C:/ClusterStorage/blob-1.vhd",
      maximumblobsize: 1099511627776,
      status: "Success",
      storageaccount: "saccount1",
      susbcriptionid: "sub-1",
    },
    tags: { env: "test" },
    type: "Microsoft.Storage.Admin/farms/acquisitions",
  },
];

const LIST_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  farmId: "farm-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/acquisitions",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Acquisitions_List");
  });
});

describe("OrchidClient", () => {
  test("acquisitionsList hits the farm acquisitions path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.acquisitionsList(LIST_PARAMS);
    expect(result).toEqual(ACQUISITION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(ACQUISITIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path segments and forwards the $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.acquisitionsList({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      farmId: "farm/1",
      apiVersion: "2015-12-01-preview",
      filter: "status eq 'Success'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm%2F1/acquisitions"
    );
    expect(url.searchParams.get("$filter")).toBe("status eq 'Success'");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.acquisitionsList(LIST_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACQUISITION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.acquisitionsList(LIST_PARAMS)).resolves.toEqual(ACQUISITION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.acquisitionsList(LIST_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "farm not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.acquisitionsList(LIST_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "farm not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.acquisitionsList(LIST_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/acquisitions")).toThrow("Unsupported protocol");
    expect(() =>
      client.acquisitionsList({ subscriptionId: "", resourceGroupName: "rg", farmId: "farm" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.acquisitionsList(LIST_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/acquisitions",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("acquisitions_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACQUISITION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "acquisitions_list");
    if (!tool) {
      throw new Error("acquisitions_list tool missing");
    }
    const result = await tool.handler({ ...LIST_PARAMS, filter: "status eq 'Success'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACQUISITION_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("status eq 'Success'");
  });

  test("acquisitions_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("acquisitions_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("acquisitions_list", LIST_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACQUISITION_LIST)).fetch }));
    const ok = await server.callTool("acquisitions_list", LIST_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACQUISITION_LIST));
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("acquisitions_list");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
