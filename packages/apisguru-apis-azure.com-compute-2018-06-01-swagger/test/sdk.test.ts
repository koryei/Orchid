import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  getOperation,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface SpecDoc {
  paths: Record<string, Record<string, unknown>>;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const VERBS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specEndpointKeys(): string[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-azure.com-compute-2018-06-01-swagger.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDoc;
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const verb of VERBS) {
      if (ops[verb]) {
        keys.push(`${verb.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const expected = specEndpointKeys();
    expect(expected.length).toBeGreaterThan(0);
    expect(SDK_ENDPOINTS).toHaveLength(expected.length);
    expect(OPERATIONS).toHaveLength(expected.length);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...expected].sort());
    expect(keys).toContain("GET /providers/Microsoft.Compute/operations");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(getOperation(endpoint.operationId)?.path).toBe(endpoint.path);
    }
    expect(pathParamNames("/a/{b}/c/{d}")).toEqual(["b", "d"]);
  });
});

describe("OrchidClient", () => {
  test("invokes a GET operation with path params and api-version", async () => {
    const payload = { value: [{ name: "vm-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.invoke("VirtualMachines_List", {
      pathParams: { subscriptionId: "sub id", resourceGroupName: "rg" },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("invokes a PUT operation with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myVM" }, 201));
    const client = createClient({ fetch, accessToken: "token-value" });
    const body = { location: "westus", properties: { hardwareProfile: { vmSize: "Standard_D1_v2" } } };
    const result = await client.invoke("VirtualMachines_CreateOrUpdate", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", vmName: "myVM" },
      body,
    });
    expect(result).toEqual({ name: "myVM" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("forwards declared query parameters such as $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "img" }));
    const client = new OrchidClient({ fetch });
    await client.invoke("Images_Get", {
      pathParams: { subscriptionId: "sub", resourceGroupName: "rg", imageName: "img" },
      query: { $expand: "properties.storageProfile" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/images/img");
    expect(url.searchParams.get("$expand")).toBe("properties.storageProfile");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.invoke("Operations_List")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.invoke("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.invoke("Operations_List")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.invoke("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unknown operations, missing path params and unsafe base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.invoke("VirtualMachines_Get", {
        pathParams: { subscriptionId: "", resourceGroupName: "rg", vmName: "v" },
      })
    ).toThrow("Missing required path parameter");
    expect(() => client.invoke("Does_Not_Exist")).toThrow("Unknown operation");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.invoke("Operations_List", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(OPERATIONS.length);
    expect([...keys].sort()).toEqual(specEndpointKeys().sort());
    expect(keys).toContain("GET /providers/Microsoft.Compute/operations");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Compute/virtualMachines/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    expect(tool.name).toBe("operations_list");
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("virtual_machines_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_machines_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_machines_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      vmName: "vm",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("virtual_machine_scale_sets_start posts instance ids and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("virtual_machine_scale_sets_start", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      vmScaleSetName: "vmss",
      body: { instanceIds: ["0", "1"] },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss/start"
    );
    expect(calls[0]?.body).toBe(JSON.stringify({ instanceIds: ["0", "1"] }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
