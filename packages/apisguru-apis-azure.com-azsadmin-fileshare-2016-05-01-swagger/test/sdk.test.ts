import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FileShareClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FileShare,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "System.local";
const LOCATION = "local";
const FILE_SHARE_NAME = "SU1_Public";
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin/fabricLocations/${LOCATION}/fileShares`;
const BASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/fileShares";

const FILE_SHARE: FileShare = {
  id: `${BASE_PATH}/${FILE_SHARE_NAME}`,
  location: LOCATION,
  name: FILE_SHARE_NAME,
  properties: { associatedVolume: "05c1cbb7", uncPath: "\\\\SU1FileServer.azurestack.local\\SU1_Public" },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/fileShares",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${BASE_TEMPLATE}`,
      `GET ${BASE_TEMPLATE}/{fileShare}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FileShareClient", () => {
  test("listFileShares targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [FILE_SHARE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new FileShareClient({ fetch, token: "secret-token" });
    const result = await client.listFileShares({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      filter: "name eq 'SU1_Public'",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(BASE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'SU1_Public'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getFileShare fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_SHARE));
    const client = createClient({ fetch });
    const result = await client.getFileShare({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      fileShare: FILE_SHARE_NAME,
    });
    expect(result).toEqual(FILE_SHARE);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${FILE_SHARE_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [FILE_SHARE] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new FileShareClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listFileShares({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new FileShareClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getFileShare({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        fileShare: FILE_SHARE_NAME,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new FileShareClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getFileShare({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        fileShare: "../secrets",
      })
    ).rejects.toThrow("Unsafe path parameter: fileShare");

    const missing = new FileShareClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getFileShare({
        subscriptionId: "",
        resourceGroupName: RESOURCE_GROUP,
        location: LOCATION,
        fileShare: FILE_SHARE_NAME,
      })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new FileShareClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listFileShares({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, location: LOCATION })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new FileShareClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("file_shares_list handler executes the SDK call", async () => {
    const payload = { value: [FILE_SHARE] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new FileShareClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "file_shares_list");
    if (!tool) {
      throw new Error("file_shares_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("file_shares_get validates input, reports HTTP failures and rejects unknown tools", async () => {
    const { fetch, calls } = mockFetch(() => json(FILE_SHARE));
    const server = createMcpServer(new FileShareClient({ fetch }));
    const invalid = await server.callTool("file_shares_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      fileShare: "",
    });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("file_shares_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
      fileShare: FILE_SHARE_NAME,
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${FILE_SHARE_NAME}`);

    const failing = createMcpServer(new FileShareClient({ fetch: mockFetch(() => json({ message: "forbidden" }, 403)).fetch }));
    const failure = await failing.callTool("file_shares_list", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
