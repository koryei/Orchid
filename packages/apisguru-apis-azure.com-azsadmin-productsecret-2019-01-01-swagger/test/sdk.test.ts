import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  PRODUCT_PACKAGES_SECRETS_PATH,
  PRODUCT_SECRET_IMPORT_PATH,
  PRODUCT_SECRET_PATH,
  PRODUCT_SECRET_VALIDATE_PATH,
  ProductSecretClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ProductSecret,
  type ProductSecretsList,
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

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const PRODUCT = "Microsoft.IotHubPreview.1.0.2";
const SECRET = "sslCert";

const SECRETS: ProductSecretsList = {
  value: [
    {
      id: `/subscriptions/${SUB}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/${PRODUCT}/secrets/AdHoc`,
      name: `global/${PRODUCT}/AdHoc`,
      type: "Microsoft.Deployment.Admin/locations/productPackages/secrets",
      properties: {
        description: "This is an ad-hoc secret.",
        expiresAfter: "P365D",
        provisioningState: "Succeeded",
        secretKind: "AdHoc",
        secretState: { rotationStatus: "None", status: "NotUploaded" },
      },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const SECRET_DETAIL: ProductSecret = {
  id: `/subscriptions/${SUB}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/${PRODUCT}/secrets/${SECRET}`,
  name: `global/${PRODUCT}/${SECRET}`,
  type: "Microsoft.Deployment.Admin/locations/productPackages/secrets",
  properties: {
    description: "Application SSL certificate.",
    expiresAfter: "P365D",
    provisioningState: "Succeeded",
    secretDescriptor: { alternativeDnsNames: [], keyLength: 3072 },
    secretKind: "Certificate",
    secretState: { rotationStatus: "None", status: "NotUploaded" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${PRODUCT_PACKAGES_SECRETS_PATH}`,
      `GET ${PRODUCT_SECRET_PATH}`,
      `POST ${PRODUCT_SECRET_IMPORT_PATH}`,
      `POST ${PRODUCT_SECRET_VALIDATE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ProductSecretClient", () => {
  test("productSecretsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const client = new ProductSecretClient({ fetch });
    const result = await client.productSecretsList({ subscriptionId: SUB, productId: PRODUCT });
    expect(result).toEqual(SECRETS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/${PRODUCT}/secrets`
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("productSecretsGet interpolates subscription, product and secret name", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRET_DETAIL));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.productSecretsGet({
      subscriptionId: SUB,
      productId: PRODUCT,
      secretName: SECRET,
    });
    expect(result.properties?.secretKind).toBe("Certificate");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Deployment.Admin/locations/global/productSecrets/${PRODUCT}/secrets/${SECRET}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("productSecretsImport posts the secret parameters as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new ProductSecretClient({ fetch });
    const params = { subscriptionId: SUB, productId: PRODUCT, secretName: SECRET };
    await client.productSecretsImport(params, { pfxFileName: "/certs/a.pfx", pfxPassword: "pw" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/secrets/${SECRET}/import`)).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      pfxFileName: "/certs/a.pfx",
      pfxPassword: "pw",
    });
  });

  test("productSecretsValidate posts to the validate action", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new ProductSecretClient({ fetch });
    await client.productSecretsValidate(
      { subscriptionId: SUB, productId: PRODUCT, secretName: SECRET, apiVersion: "2019-02-02" },
      { password: "secret" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith(`/secrets/${SECRET}/validate`)).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-02-02");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ password: "secret" });
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const client = new ProductSecretClient({ fetch, accessToken: "token-value" });
    await client.productSecretsList({ subscriptionId: SUB, productId: PRODUCT });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(SECRETS)
    );
    const client = new ProductSecretClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.productSecretsList({ subscriptionId: SUB, productId: PRODUCT })
    ).resolves.toEqual(SECRETS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new ProductSecretClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .productSecretsGet({ subscriptionId: SUB, productId: PRODUCT, secretName: SECRET })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces 404 for a missing product secret without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Not Found" }, 404));
    const client = new ProductSecretClient({ fetch, maxRetries: 3 });
    await expect(
      client.productSecretsGet({ subscriptionId: SUB, productId: PRODUCT, secretName: SECRET })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProductSecretClient({ fetch, maxRetries: 0 });
    await expect(
      client.productSecretsList({ subscriptionId: SUB, productId: PRODUCT })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and unsafe path values", () => {
    const ftpClient = new ProductSecretClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/secrets")).toThrow("Unsupported protocol");
    expect(() =>
      new ProductSecretClient().buildPath("/secrets/{secretName}", {})
    ).toThrow("Missing required path parameter");
    expect(() =>
      new ProductSecretClient().buildPath("/secrets/{secretName}", { secretName: "../admin" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      new ProductSecretClient().buildPath("/secrets/{secretName}", { secretName: "a/b" })
    ).toThrow("Unsafe path parameter");
    expect(
      new ProductSecretClient().buildPath("/secrets/{secretName}", { secretName: "sslCert" })
    ).toBe("/secrets/sslCert");
  });

  test("keeps protocol-relative paths on the configured origin (SSRF guard)", () => {
    const url = new ProductSecretClient().buildUrl("//evil.test/secrets");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toBe("//evil.test/secrets");
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const injected = new ProductSecretClient({
      fetch,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(
      injected.productSecretsList({ subscriptionId: SUB, productId: PRODUCT })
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
    const client = new ProductSecretClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.productSecretsList({ subscriptionId: SUB, productId: PRODUCT }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out stalled requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new ProductSecretClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(
      client.productSecretsList({ subscriptionId: SUB, productId: PRODUCT })
    ).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_secrets_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const tools = createMcpTools(new ProductSecretClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_secrets_list");
    if (!tool) {
      throw new Error("product_secrets_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, productId: PRODUCT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SECRETS));
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/productPackages/");
  });

  test("product_secrets_get handler returns the secret details", async () => {
    const { fetch } = mockFetch(() => json(SECRET_DETAIL));
    const tools = createMcpTools(new ProductSecretClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_secrets_get");
    if (!tool) {
      throw new Error("product_secrets_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      productId: PRODUCT,
      secretName: SECRET,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SECRET_DETAIL));
  });

  test("import and validate handlers post the secret parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const tools = createMcpTools(new ProductSecretClient({ fetch }));
    for (const name of ["product_secrets_import", "product_secrets_validate"]) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler({
        subscriptionId: SUB,
        productId: PRODUCT,
        secretName: SECRET,
        secretParameters: { symmetricKey: "key" },
      });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ symmetricKey: "key" });
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new ProductSecretClient({ fetch }));
    const invalid = await server.callTool("product_secrets_list", { productId: PRODUCT });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("product_secrets_list", {
      subscriptionId: SUB,
      productId: PRODUCT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(SECRETS));
    const server = createMcpServer(new ProductSecretClient({ fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("product_secrets_list", {
      subscriptionId: SUB,
      productId: PRODUCT,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SECRETS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(SECRETS));
    const tools = createMcpTools(new ProductSecretClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("product_secrets_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      productId: PRODUCT,
      extra: true,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
