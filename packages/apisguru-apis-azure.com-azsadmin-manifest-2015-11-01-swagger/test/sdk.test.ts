import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MANIFESTS_PATH,
  MANIFEST_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Manifest,
  type ManifestList,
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

const MANIFEST: Manifest = {
  alwaysRoutable: false,
  displayName: "Compute Resource Provider",
  enabled: true,
  extensionCollection: {
    extensions: {
      value: [
        {
          name: "Microsoft_Azure_Compute",
          uri: "https://compute.hosting.local.azurestack.external/compute",
        },
      ],
    },
    version: "1.0.0.0",
  },
  metadata: { "Microsoft.Insights": { version: "1.0" } },
  name: "Microsoft-Compute--local--Default",
  namespace: "Microsoft.Compute",
  providerAuthorization: {
    applicationId: "a40e9da3-94ee-4180-8031-cce50fcdf9f3",
    roleDefinitionId: "b24988ac-6180-42a0-ab88-20f7382dd24c",
  },
  providerLocation: "local",
  providerType: "NotSpecified",
  provisioningState: "Succeeded",
  resourceGroupName: "system.local",
  resourceLocation: "local",
  resourceTags: { env: "dev" },
  resourceTypes: {
    value: [
      {
        name: "virtualMachines",
        routingType: "Default",
        marketplaceType: "NotSpecified",
        resourceDeletionPolicy: "NotSpecified",
        inGlobalLocation: false,
      },
    ],
  },
  routingResourceManagerType: "Default",
  subscriptionId: "20ff7fc3-e762-44dd-bd96-b71116dcdc23",
};

const MANIFESTS: ManifestList = { value: [MANIFEST] };

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const TARGET = { subscriptionId: SUBSCRIPTION_ID };

const CONCRETE_LIST_PATH = `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Subscriptions.Admin/manifests`;
const CONCRETE_GET_PATH = `${CONCRETE_LIST_PATH}/Microsoft-Compute--local--Default`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${MANIFESTS_PATH}`, `GET ${MANIFEST_PATH}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("manifestsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFESTS));
    const client = new OrchidClient({ fetch });
    const result = await client.manifestsList(TARGET);
    expect(result).toEqual(MANIFESTS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("manifestsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFEST));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.manifestsGet({
      ...TARGET,
      manifestName: "Compute Resource Provider",
    });
    expect(result).toEqual(MANIFEST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_LIST_PATH}/Compute%20Resource%20Provider`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFEST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.manifestsGet({ ...TARGET, manifestName: "Microsoft-Compute--local--Default" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(MANIFESTS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.manifestsList(TARGET)).resolves.toEqual(MANIFESTS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.manifestsList(TARGET).catch((err: unknown) => err);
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
    await expect(client.manifestsList(TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.manifestsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/manifests")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(
      httpsClient.manifestsGet({ ...TARGET, manifestName: "../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(httpsClient.manifestsList({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/manifests/{manifestName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFESTS));
    const client = new OrchidClient({ fetch });
    await expect(client.manifestsList(TARGET)).resolves.toEqual(MANIFESTS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.manifestsList(TARGET)).rejects.toThrow("Invalid CRLF sequence");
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
    await expect(client.manifestsList(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${MANIFESTS_PATH}`, `GET ${MANIFEST_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/Microsoft-Compute--local--Default")
        ? json(MANIFEST)
        : json(MANIFESTS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "manifests_list");
    const getTool = tools.find((entry) => entry.name === "manifests_get");
    if (!listTool || !getTool) {
      throw new Error("manifest tools missing");
    }
    const listResult = await listTool.handler(TARGET);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(MANIFESTS));
    const getResult = await getTool.handler({
      ...TARGET,
      manifestName: "Microsoft-Compute--local--Default",
    });
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toBe(JSON.stringify(MANIFEST));
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONCRETE_GET_PATH);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("manifests_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("manifests_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(MANIFESTS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.tools).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("manifests_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(MANIFESTS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(MANIFESTS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("manifests_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
