import { describe, expect, it } from "bun:test";
import {
  CheckoutClient,
  CheckoutError,
  SDK_ENDPOINTS,
  createMcpTools,
  MCP_TOOLS,
  type JsonObject,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

function createMockFetch(
  responder: (req: RecordedRequest) => { status?: number; body?: unknown; raw?: string }
): { fetch: typeof globalThis.fetch; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const mockFetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    const req: RecordedRequest = {
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(req);
    const result = responder(req);
    return new Response(result.raw ?? JSON.stringify(result.body ?? {}), {
      status: result.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetch: mockFetch as typeof globalThis.fetch, requests };
}

function toolByName(tools: ReturnType<typeof createMcpTools>, name: string) {
  const tool = tools.find((t) => t.name === name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool;
}

describe("CheckoutClient", () => {
  it("posts a payment to /payments with JSON body and API key header", async () => {
    const { fetch, requests } = createMockFetch(() => ({
      body: { pspReference: "993617894906488A", resultCode: "Authorised" },
    }));
    const client = new CheckoutClient({ apiKey: "test-key", fetch });
    const res = await client.payments({ merchantAccount: "M", amount: { value: 1000, currency: "EUR" } });
    expect(res["resultCode"]).toBe("Authorised");
    expect(requests).toHaveLength(1);
    const req = requests[0]!;
    expect(req.method).toBe("POST");
    expect(req.url).toBe("https://checkout-test.adyen.com/v46/payments");
    expect(req.headers["x-api-key"]).toBe("test-key");
    expect(req.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(req.body ?? "{}")).toEqual({
      merchantAccount: "M",
      amount: { value: 1000, currency: "EUR" },
    });
  });

  it("substitutes path parameters and issues GET for payment links", async () => {
    const { fetch, requests } = createMockFetch(() => ({ body: { id: "PL123", status: "active" } }));
    const client = new CheckoutClient({ fetch });
    const res = await client.getPaymentLink("PL123");
    expect(res["id"]).toBe("PL123");
    expect(requests[0]!.method).toBe("GET");
    expect(requests[0]!.url).toBe("https://checkout-test.adyen.com/v46/paymentLinks/PL123");
    expect(requests[0]!.body).toBeUndefined();
  });

  it("rejects path traversal in path parameters", async () => {
    const { fetch } = createMockFetch(() => ({ body: {} }));
    const client = new CheckoutClient({ fetch });
    await expect(client.getPaymentLink("../admin")).rejects.toThrow(CheckoutError);
  });

  it("raises CheckoutError with status and body on HTTP failures", async () => {
    const { fetch } = createMockFetch(() => ({
      status: 422,
      body: { errorCode: "14_030", message: "Return URL is missing.", status: 422 },
    }));
    const client = new CheckoutClient({ fetch });
    try {
      await client.paymentMethods({ merchantAccount: "M" });
      throw new Error("expected failure");
    } catch (err) {
      expect(err).toBeInstanceOf(CheckoutError);
      const apiErr = err as CheckoutError;
      expect(apiErr.status).toBe(422);
      expect((apiErr.body as JsonObject)["errorCode"]).toBe("14_030");
    }
  });

  it("sends idempotency keys and PATCH bodies for payment link updates", async () => {
    const { fetch, requests } = createMockFetch(() => ({ body: { status: "expired" } }));
    const client = new CheckoutClient({ fetch });
    await client.updatePaymentLink("PL9", { status: "expired" }, { idempotencyKey: "abc-123" });
    expect(requests[0]!.method).toBe("PATCH");
    expect(requests[0]!.headers["idempotency-key"]).toBe("abc-123");
    expect(requests[0]!.url).toBe("https://checkout-test.adyen.com/v46/paymentLinks/PL9");
  });

  it("blocks CRLF header injection", async () => {
    const { fetch } = createMockFetch(() => ({ body: {} }));
    const client = new CheckoutClient({ fetch, headers: { "x-test": "a\r\nb" } });
    await expect(client.originKeys({ originDomains: [] })).rejects.toThrow(CheckoutError);
  });
});

describe("SDK_ENDPOINTS", () => {
  it("exposes unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(21);
  });
});

describe("MCP tools", () => {
  it("declares one tool per SDK endpoint with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  it("runs the payments handler through the SDK client", async () => {
    const { fetch, requests } = createMockFetch(() => ({ body: { resultCode: "Authorised" } }));
    const tools = createMcpTools(new CheckoutClient({ fetch }));
    const handler = toolByName(tools, "post-payments");
    const parsed = handler.inputSchema.safeParse({ body: { merchantAccount: "M" } });
    expect(parsed.success).toBe(true);
    const result = await handler.handler({ body: { merchantAccount: "M" } });
    expect(result["resultCode"]).toBe("Authorised");
    expect(requests[0]!.url).toBe("https://checkout-test.adyen.com/v46/payments");
  });

  it("validates required path parameters before calling the API", async () => {
    const { fetch, requests } = createMockFetch(() => ({ body: {} }));
    const tools = createMcpTools(new CheckoutClient({ fetch }));
    const tool = toolByName(tools, "post-payments-paymentPspReference-captures");
    await expect(tool.handler({ body: {} })).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });

  it("rejects malformed input via the Zod schema", () => {
    const tool = toolByName(MCP_TOOLS, "get-paymentLinks-linkId");
    expect(tool.inputSchema.safeParse({ linkId: 42 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ linkId: "PL1" }).success).toBe(true);
  });
});
