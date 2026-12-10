import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  PRODUCT_DEPLOYMENTS_PATH,
  PRODUCT_DEPLOYMENT_PATH,
  ProductDeploymentClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ProductDeploymentsList,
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

function empty(status = 200): Response {
  return new Response(null, { status });
}

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const PRODUCT = "Microsoft.IotHubPreview";

const LIST_PAYLOAD: ProductDeploymentsList = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/microsoft.iothubpreview`,
      name: "global/microsoft.iothubpreview",
      type: "Microsoft.Deployment.Admin/locations/productDeployments",
      properties: { provisioningState: "Succeeded", status: "None" },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const ENTITY_PAYLOAD = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/microsoft.iothubpreview`,
  name: "global/microsoft.iothubpreview",
  type: "Microsoft.Deployment.Admin/locations/productDeployments",
  properties: {
    provisioningState: "Succeeded",
    status: "BootstrapSucceeded",
    productId: PRODUCT,
    subscriptionId: "c487a9cf-9841-44fa-9370-7b9e094db57e",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${PRODUCT_DEPLOYMENTS_PATH}`,
      `GET ${PRODUCT_DEPLOYMENT_PATH}`,
      `POST ${PRODUCT_DEPLOYMENT_PATH}/bootstrap`,
      `POST ${PRODUCT_DEPLOYMENT_PATH}/deploy`,
      `POST ${PRODUCT_DEPLOYMENT_PATH}/lock`,
      `POST ${PRODUCT_DEPLOYMENT_PATH}/remove`,
      `POST ${PRODUCT_DEPLOYMENT_PATH}/rotateSecrets`,
      `POST ${PRODUCT_DEPLOYMENT_PATH}/unlock`,
    ]);
    expect(keys).toHaveLength(8);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ProductDeploymentClient", () => {
  test("list sends subscription path and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_PAYLOAD));
    const result = await new ProductDeploymentClient({ fetch }).list({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(LIST_PAYLOAD);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments`
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get returns the product deployment entity", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTITY_PAYLOAD));
    const entity = await createClient({ fetch }).get({
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT,
      apiVersion: "2020-01-01",
    });
    expect(entity.properties?.status).toBe("BootstrapSucceeded");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/productDeployments/${PRODUCT}`)).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("bootstrap, deploy and unlock post JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new ProductDeploymentClient({ fetch });
    await client.bootstrap({
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT,
      body: { version: "1.0.0" },
    });
    await client.deploy({
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT,
      body: { version: "1.0.1", parameters: "{}" },
    });
    await client.unlock({
      subscriptionId: SUBSCRIPTION,
      productId: PRODUCT,
      body: { duration: "PT1H" },
    });
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "bootstrap",
      "deploy",
      "unlock",
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ version: "1.0.0" }));
    expect(calls[1]?.body).toBe(JSON.stringify({ version: "1.0.1", parameters: "{}" }));
    expect(calls[2]?.body).toBe(JSON.stringify({ duration: "PT1H" }));
  });

  test("lock, remove and rotateSecrets post without a body", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new ProductDeploymentClient({ fetch });
    const params = { subscriptionId: SUBSCRIPTION, productId: PRODUCT };
    await client.lock(params);
    await client.remove(params);
    await client.rotateSecrets(params);
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "lock",
      "remove",
      "rotateSecrets",
    ]);
    expect(calls.every((call) => call.body === undefined)).toBe(true);
    expect(calls.every((call) => call.headers.get("Content-Type") === null)).toBe(true);
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_PAYLOAD));
    await new ProductDeploymentClient({ fetch, accessToken: "token-value" }).list({
      subscriptionId: SUBSCRIPTION,
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(LIST_PAYLOAD)
    );
    const client = new ProductDeploymentClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(LIST_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new ProductDeploymentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .list({ subscriptionId: SUBSCRIPTION })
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
    const client = new ProductDeploymentClient({ fetch, maxRetries: 3 });
    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProductDeploymentClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols and unsafe path values", () => {
    const client = new ProductDeploymentClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/productDeployments")).toThrow("Unsupported protocol");
    expect(() =>
      new ProductDeploymentClient().buildPath("/products/{productId}", {})
    ).toThrow("Missing required path parameter");
    expect(() =>
      new ProductDeploymentClient().buildPath("/products/{productId}", {
        productId: "../secrets",
      })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      new ProductDeploymentClient().buildPath("/products/{productId}", { productId: "a/b" })
    ).toThrow("Unsafe path parameter");
    expect(
      new ProductDeploymentClient().buildPath("/products/{productId}", { productId: "Microsoft.IotHub" })
    ).toBe("/products/Microsoft.IotHub");
  });

  test("keeps protocol-relative paths on the configured origin (SSRF guard)", () => {
    const url = new ProductDeploymentClient().buildUrl("//evil.test/productDeployments");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toBe("//evil.test/productDeployments");
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_PAYLOAD));
    const injected = new ProductDeploymentClient({
      fetch,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(injected.list({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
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
    const client = new ProductDeploymentClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.list({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out stalled requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new ProductDeploymentClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the matching SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/productDeployments") ? json(LIST_PAYLOAD) : json(ENTITY_PAYLOAD)
    );
    const server = createMcpServer(new ProductDeploymentClient({ fetch }));
    const input = { subscriptionId: SUBSCRIPTION, productId: PRODUCT };
    const listResult = await server.callTool("product_deployments_list", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(LIST_PAYLOAD));
    const getResult = await server.callTool("product_deployments_get", input);
    expect(getResult.content[0]?.text).toBe(JSON.stringify(ENTITY_PAYLOAD));
    expect(calls).toHaveLength(2);
  });

  test("action tools reach their own paths", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const tools = createMcpTools(new ProductDeploymentClient({ fetch }));
    const input = { subscriptionId: SUBSCRIPTION, productId: PRODUCT };
    const byName = (name: string) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      return tool;
    };
    await byName("product_deployments_bootstrap").handler({ ...input, body: { version: "1" } });
    await byName("product_deployments_deploy").handler({ ...input, body: { parameters: "{}" } });
    await byName("product_deployments_lock").handler(input);
    await byName("product_deployments_remove").handler(input);
    await byName("product_deployments_rotate_secrets").handler(input);
    await byName("product_deployments_unlock").handler({ ...input, body: { duration: "PT1H" } });
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "bootstrap",
      "deploy",
      "lock",
      "remove",
      "rotateSecrets",
      "unlock",
    ]);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new ProductDeploymentClient({ fetch }));
    const invalid = await server.callTool("product_deployments_list", { subscriptionId: 5 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("product_deployments_list", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(LIST_PAYLOAD));
    const server = createMcpServer(new ProductDeploymentClient({ fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_PAYLOAD));
    const tools = createMcpTools(new ProductDeploymentClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("product_deployments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
