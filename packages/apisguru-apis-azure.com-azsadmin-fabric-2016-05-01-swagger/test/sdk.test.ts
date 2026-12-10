import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FabricClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { assertOriginPinned, json, mockFetch } from "./patch-ssrf";

const OPERATIONS_PATH = "/providers/Microsoft.Fabric.Admin/operations";

const OPERATION_LIST: OperationList = {
  value: [
    {
      name: "Microsoft.Fabric.Admin/scaleUnits/ScaleIn",
      display: {
        description: "Add a Node to a Scale Unit",
        operation: "Add a Node to a Scale Unit",
        provider: "Microsoft Fabric Resource Provider",
        resource: "Scale Unit",
      },
    },
    {
      name: "Microsoft.Fabric.Admin/infraRoleInstances/Reboot",
      display: {
        description: "Reboot an Infrastructure Role Instance",
        operation: "Reboot an Infrastructure Role Instance",
        provider: "Microsoft Fabric Resource Provider",
        resource: "Infrastructure Role Instance",
      },
    },
  ],
  nextLink: "https://adminmanagement.local.azurestack.external/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${OPERATIONS_PATH}`]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FabricClient", () => {
  test("listOperations targets the admin host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const client = new FabricClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();

    expect(result).toEqual(OPERATION_LIST);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("listOperations forwards the OData $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2016-05-01" });
    await client.listOperations({ filter: "name eq 'Microsoft.Fabric.Admin/scaleUnits/ScaleIn'" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'Microsoft.Fabric.Admin/scaleUnits/ScaleIn'");
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATION_LIST)
    );
    const client = new FabricClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATION_LIST);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new FabricClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON and header injection, and pins the request origin", async () => {
    const malformed = new FabricClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const injected = new FabricClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      token: "bad\r\nX-Evil: 1",
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new FabricClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
    const pinned = new FabricClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/steal");
    assertOriginPinned(pinned, "https://example.test");
    expect(pinned.host).toBe("example.test");
  });

  test("aborts in-flight requests on timeout and on an external signal", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }
      });

    const timedOut = new FabricClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(timedOut.listOperations()).rejects.toThrow("aborted");

    const controller = new AbortController();
    const pending = new FabricClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 60_000 });
    const request = pending.listOperations({}, { signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toThrow("aborted");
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
    expect(MCP_TOOLS).toHaveLength(1);
  });

  test("fabric_list_operations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_LIST));
    const tools = createMcpTools(new FabricClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fabric_list_operations");
    if (!tool) {
      throw new Error("fabric_list_operations tool missing");
    }
    const result = await tool.handler({ filter: "provider eq 'Microsoft Fabric Resource Provider'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATION_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe(
      "provider eq 'Microsoft Fabric Resource Provider'"
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new FabricClient({ fetch }));

    const invalid = await server.callTool("fabric_list_operations", { filter: 42 });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("fabric_list_operations", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
