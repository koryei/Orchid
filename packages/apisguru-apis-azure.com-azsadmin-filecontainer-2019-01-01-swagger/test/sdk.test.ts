import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FILE_CONTAINERS_PATH,
  FILE_CONTAINER_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FileContainersList,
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

const CONTAINER = {
  id: "/subscriptions/sub-1/providers/Microsoft.Deployment.Admin/locations/global/fileContainers/Microsoft.NullProvider.1.1",
  location: "global",
  name: "global/Microsoft.NullProvider.1.1",
  type: "Microsoft.Deployment.Admin/locations/fileContainers",
  properties: {
    postCopyAction: "Unzip" as const,
    provisioningState: "Succeeded",
    uri: "https://deploymentrp.blob.example.net/container/",
  },
};

const CONTAINER_LIST: FileContainersList = {
  value: [CONTAINER],
  nextLink: "https://management.azure.com/next",
};

const SUBSCRIPTION = { subscriptionId: "sub-1" };
const CONTAINER_ID = "Microsoft.NullProvider.1.1";

const LIST_PATH =
  "/subscriptions/sub-1/providers/Microsoft.Deployment.Admin/locations/global/fileContainers";
const ITEM_PATH = `${LIST_PATH}/${CONTAINER_ID}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${FILE_CONTAINERS_PATH}`,
      `DELETE ${FILE_CONTAINER_PATH}`,
      `GET ${FILE_CONTAINER_PATH}`,
      `PUT ${FILE_CONTAINER_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fileContainersList sends api-version and parses the list", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.fileContainersList(SUBSCRIPTION);
    expect(result).toEqual(CONTAINER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fileContainersGet interpolates path params and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER));
    const client = createClient({ fetch, apiVersion: "2020-02-02" });
    const result = await client.fileContainersGet({
      ...SUBSCRIPTION,
      fileContainerId: CONTAINER_ID,
    });
    expect(result).toEqual(CONTAINER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-02-02");
  });

  test("fileContainersCreate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER));
    const client = new OrchidClient({ fetch });
    await client.fileContainersCreate({
      ...SUBSCRIPTION,
      fileContainerId: CONTAINER_ID,
      body: { postCopyAction: "Unzip", sourceUri: "https://files.example.net/a.zip" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      postCopyAction: "Unzip",
      sourceUri: "https://files.example.net/a.zip",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("fileContainersDelete resolves on 200 and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.fileContainersDelete({ ...SUBSCRIPTION, fileContainerId: CONTAINER_ID })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.fileContainersList(SUBSCRIPTION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(CONTAINER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fileContainersList(SUBSCRIPTION)).resolves.toEqual(CONTAINER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fileContainersList(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 404 errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.fileContainersGet({ ...SUBSCRIPTION, fileContainerId: CONTAINER_ID })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fileContainersList(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/fileContainers")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() =>
      client.fileContainersGet({ ...SUBSCRIPTION, fileContainerId: "../secrets" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.fileContainersGet({ subscriptionId: "", fileContainerId: CONTAINER_ID })
    ).toThrow("Missing required path parameter");
    expect(() => client.buildPath("/fileContainers/{fileContainerId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.fileContainersList(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
      client.fileContainersList(SUBSCRIPTION, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${FILE_CONTAINERS_PATH}`,
      `GET ${FILE_CONTAINER_PATH}`,
      `PUT ${FILE_CONTAINER_PATH}`,
      `DELETE ${FILE_CONTAINER_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("file_containers_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "file_containers_list");
    if (!tool) {
      throw new Error("file_containers_list tool missing");
    }
    const result = await tool.handler(SUBSCRIPTION);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONTAINER_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LIST_PATH);
  });

  test("file_containers_create and delete handlers issue the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(CONTAINER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("file_containers_create", {
      ...SUBSCRIPTION,
      fileContainerId: CONTAINER_ID,
      postCopyAction: "Unzip",
      sourceUri: "https://files.example.net/a.zip",
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify(CONTAINER));
    expect(calls[0]?.method).toBe("PUT");
    const deleted = await server.callTool("file_containers_delete", {
      ...SUBSCRIPTION,
      fileContainerId: CONTAINER_ID,
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("file_containers_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("file_containers_get", {
      ...SUBSCRIPTION,
      fileContainerId: CONTAINER_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(CONTAINER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(4);
    expect(server.tools).toHaveLength(4);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("file_containers_list", SUBSCRIPTION);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CONTAINER_LIST));
  });

  test("rejects extra properties on the tool input schema without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTAINER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("file_containers_list tool missing");
    }
    const result = await tool.handler({ ...SUBSCRIPTION, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
