import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UpdateRun,
  type UpdateRunList,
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

const PREFIX =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}";
const TOP_COLLECTION = `${PREFIX}/updateRuns`;
const TOP_ITEM = `${TOP_COLLECTION}/{runName}`;
const UPDATE_COLLECTION = `${PREFIX}/updates/{updateName}/updateRuns`;
const UPDATE_ITEM = `${UPDATE_COLLECTION}/{runName}`;
const UPDATE_RERUN = `${UPDATE_ITEM}/rerun`;

function fill(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(value);
  }
  return out;
}

const PATH_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.Redmond",
  updateLocation: "Redmond",
  updateName: "Microsoft1.0.180302.1",
  runName: "run-1",
};

const TOP_COLLECTION_URL = fill(TOP_COLLECTION, PATH_PARAMS);
const TOP_ITEM_URL = fill(TOP_ITEM, PATH_PARAMS);
const UPDATE_COLLECTION_URL = fill(UPDATE_COLLECTION, PATH_PARAMS);
const UPDATE_ITEM_URL = fill(UPDATE_ITEM, PATH_PARAMS);
const UPDATE_RERUN_URL = fill(UPDATE_RERUN, PATH_PARAMS);

const RUN: UpdateRun = {
  id: UPDATE_ITEM_URL,
  location: "Redmond",
  name: "run-1",
  properties: {
    duration: "PT14H43M50.0644552S",
    progress: {
      description: "Update Azure Stack.",
      name: "Unnamed step",
      status: "Success",
      steps: [
        { description: "Perform engine update.", name: "Engine Update", status: "Success", steps: [] },
      ],
    },
    state: "Succeeded",
    timeStarted: "2018-03-02T17:25:22.818Z",
  },
  tags: {},
  type: "Microsoft.Update.Admin/updateLocations/updates/updateRuns",
};

const RUN_LIST: UpdateRunList = {
  value: [RUN],
  nextLink: `https://adminmanagement.local.azurestack.external${TOP_COLLECTION_URL}?page=2`,
};

function client(fetch: FetchLike, extra: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    accessToken: "token-value",
    subscriptionId: "sub-1",
    resourceGroupName: "System.Redmond",
    updateLocation: "Redmond",
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TOP_COLLECTION}`,
      `GET ${TOP_ITEM}`,
      `GET ${UPDATE_COLLECTION}`,
      `GET ${UPDATE_ITEM}`,
      `POST ${UPDATE_RERUN}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "UpdateRuns_ListTopLevel",
      "UpdateRuns_GetTopLevel",
      "UpdateRuns_List",
      "UpdateRuns_Get",
      "UpdateRuns_Rerun",
    ]);
  });
});

describe("OrchidClient", () => {
  test("updateRunsListTopLevel hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    const result = await client(fetch).updateRunsListTopLevel();
    expect(result).toEqual(RUN_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(TOP_COLLECTION_URL);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("updateRunsGetTopLevel appends the encoded runName segment", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN));
    const result = await client(fetch).updateRunsGetTopLevel({ runName: "run 1" });
    expect(result).toEqual(RUN);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${TOP_COLLECTION_URL}/run%201`);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("updateRunsList targets the update scoped collection", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    await client(fetch).updateRunsList({ updateName: "Microsoft1.0.180302.1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(UPDATE_COLLECTION_URL);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("updateRunsGet targets the update scoped item", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN));
    await client(fetch).updateRunsGet({ updateName: "Microsoft1.0.180302.1", runName: "run-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(UPDATE_ITEM_URL);
  });

  test("updateRunsRerun posts to the rerun path and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const result = await client(fetch).updateRunsRerun({
      updateName: "Microsoft1.0.180302.1",
      runName: "run-1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(UPDATE_RERUN_URL);
  });

  test("per-call path parameters override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN));
    await client(fetch, { subscriptionId: undefined }).updateRunsGetTopLevel({
      subscriptionId: "sub-2",
      resourceGroupName: "Other.rg",
      updateLocation: "other",
      runName: "run-9",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-2/resourcegroups/Other.rg/providers/Microsoft.Update.Admin/updateLocations/other/updateRuns/run-9"
    );
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(
      client(fetch, { subscriptionId: undefined }).updateRunsListTopLevel()
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("unsafe path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(client(fetch).updateRunsGetTopLevel({ runName: "../../secrets" })).rejects.toThrow(
      "Unsafe path parameter: runName"
    );
    expect(calls).toHaveLength(0);
  });

  test("supports a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    await client(fetch, {
      baseUrl: "https://example.test/",
      accessToken: undefined,
      headers: { "x-ms-client-request-id": "abc" },
    }).updateRunsListTopLevel();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(TOP_COLLECTION_URL);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RUN_LIST)
    );
    await expect(
      client(fetch, { baseDelayMs: 1, maxRetries: 2 }).updateRunsListTopLevel()
    ).resolves.toEqual(RUN_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const error = await client(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .updateRunsGetTopLevel({ runName: "run-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    await expect(client(fetch, { maxRetries: 3 }).updateRunsListTopLevel()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).updateRunsListTopLevel()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(
      client(fetchImpl, { maxRetries: 0 }).updateRunsListTopLevel({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const instance = createClient({ baseUrl: "ftp://example.test" });
    expect(() => instance.buildUrl(TOP_COLLECTION_URL)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    await expect(
      client(fetch, { headers: { "x-bad": "a\r\nb" } }).updateRunsListTopLevel()
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TOP_COLLECTION}`,
      `GET ${TOP_ITEM}`,
      `GET ${UPDATE_COLLECTION}`,
      `GET ${UPDATE_ITEM}`,
      `POST ${UPDATE_RERUN}`,
    ]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "UpdateRuns_ListTopLevel",
      "UpdateRuns_GetTopLevel",
      "UpdateRuns_List",
      "UpdateRuns_Get",
      "UpdateRuns_Rerun",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("update_runs_list_top_level handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    const tool = createMcpTools(client(fetch)).find(
      (entry) => entry.name === "update_runs_list_top_level"
    );
    if (!tool) {
      throw new Error("update_runs_list_top_level tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RUN_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TOP_COLLECTION_URL);
  });

  test("update_runs_get_top_level handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN));
    const result = await createMcpServer(client(fetch)).callTool("update_runs_get_top_level", {
      runName: "run-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RUN));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TOP_ITEM_URL);
  });

  test("update_runs_list and update_runs_get hit update scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json(RUN_LIST));
    const server = createMcpServer(client(fetch));
    await server.callTool("update_runs_list", { updateName: "Microsoft1.0.180302.1" });
    await server.callTool("update_runs_get", {
      updateName: "Microsoft1.0.180302.1",
      runName: "run-1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(UPDATE_COLLECTION_URL);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(UPDATE_ITEM_URL);
  });

  test("update_runs_rerun handler posts to the rerun path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const result = await createMcpServer(client(fetch)).callTool("update_runs_rerun", {
      updateName: "Microsoft1.0.180302.1",
      runName: "run-1",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(UPDATE_RERUN_URL);
    expect(result.content[0]?.text).toContain("accepted");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("update_runs_list_top_level", { apiVersion: "not-a-date" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("update_runs_get", { updateName: "u" });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("update_runs_list_top_level", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(client(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
