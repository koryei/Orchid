import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DISKS_PATH,
  DISK_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Disk,
  type DiskList,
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

const SUBSCRIPTION = "04666444-56f0-4d4f-afc5-dbd6b134b084";
const DISK_ID = "423e4eb4-f791-4d13-ad5b-4d415733b0d6";

const DISK: Disk = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute.Admin/locations/redmond/disks/${DISK_ID}`,
  location: "redmond",
  name: `redmond/${DISK_ID}`,
  type: "Microsoft.Compute.Admin/locations/disks",
  properties: {
    actualSizeGB: 183,
    diskId: DISK_ID,
    diskSku: "Standard_LRS",
    diskType: "Disk",
    provisionSizeGB: 200,
    sharePath: "\\\\SU1FileServer.mydomain.com\\SU1_ObjStore_4",
    status: "Unattached",
    userResourceId:
      "/subscriptions/4496690e-348e-4dc0-addc-17395c3966ba/resourceGroups/DISKRG/providers/Microsoft.Compute/Disks/diskrptest",
  },
};

const DISK_LIST: DiskList = {
  value: [DISK],
  nextLink:
    "https://adminmanagement.local.azurestack.external/subscriptions/next?api-version=2018-07-30-preview",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${DISKS_PATH}`, `GET ${DISK_PATH}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("disksList sends path, query and api-version parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.disksList({
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
      status: "Unattached",
      count: 100,
      start: 1,
    });
    expect(result).toEqual(DISK_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute.Admin/locations/redmond/disks`
    );
    expect(url.searchParams.get("status")).toBe("Unattached");
    expect(url.searchParams.get("count")).toBe("100");
    expect(url.searchParams.get("start")).toBe("1");
    expect(url.searchParams.get("api-version")).toBe("2018-07-30-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("disksGet interpolates the DiskId path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.disksGet({
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
      diskId: DISK_ID,
    });
    expect(result).toEqual(DISK);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute.Admin/locations/redmond/disks/${DISK_ID}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("honours a per-call api version override", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK));
    const client = new OrchidClient({ fetch });
    await client.disksGet({
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
      diskId: DISK_ID,
      apiVersion: "2019-02-02",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-02-02");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.disksList({ subscriptionId: SUBSCRIPTION, location: "redmond" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(DISK_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.disksList({ subscriptionId: SUBSCRIPTION, location: "redmond" })
    ).resolves.toEqual(DISK_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .disksGet({ subscriptionId: SUBSCRIPTION, location: "redmond", diskId: DISK_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.disksList({ subscriptionId: SUBSCRIPTION, location: "redmond" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.disksList({ subscriptionId: SUBSCRIPTION, location: "redmond" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/disks")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildPath(DISK_PATH, {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new OrchidClient().buildPath(DISK_PATH, {
        subscriptionId: SUBSCRIPTION,
        location: "redmond",
        DiskId: "../secrets",
      })
    ).toThrow("Unsafe path parameter");
    const safe = new OrchidClient().buildPath(DISK_PATH, {
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
      DiskId: DISK_ID,
    });
    expect(safe.endsWith(`/disks/${DISK_ID}`)).toBe(true);
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(
      injected.disksList({ subscriptionId: SUBSCRIPTION, location: "redmond" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.disksList(
        { subscriptionId: SUBSCRIPTION, location: "redmond" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${DISKS_PATH}`, `GET ${DISK_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("disks_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "disks_list");
    if (!tool) {
      throw new Error("disks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "redmond" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DISK_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute.Admin/locations/redmond/disks`
    );
  });

  test("disks_get handler validates required input", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "disks_get");
    if (!tool) {
      throw new Error("disks_get tool missing");
    }
    const invalid = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "redmond" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
    const ok = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
      diskId: DISK_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DISK));
  });

  test("callTool reports HTTP failures and unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("disks_list", {
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools mirrors the catalogue and rejects extra properties", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    const result = await server.callTool("disks_list", {
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
      extra: true,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("disks_list", {
      subscriptionId: SUBSCRIPTION,
      location: "redmond",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DISK_LIST));
  });
});
