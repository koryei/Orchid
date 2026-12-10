import { describe, expect, test } from "bun:test";
import { ApiError, HopClient, SDK_ENDPOINTS, createHopClient } from "../src/client.js";
import { MCP_TOOLS, callTool, createMcpServer, createMcpTools } from "../src/mcp.js";
import { abortableFetch } from "./abort.patch.js";
import { jsonResponse, mockFetch } from "./head.patch.js";

const BASE_URL = "https://cal-test.adyen.com/cal/services/Hop/v5";

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(["POST /getOnboardingUrl", "POST /getPciQuestionnaireUrl"]);
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(operationIds).toEqual(["post-getOnboardingUrl", "post-getPciQuestionnaireUrl"]);
  });
});

describe("HopClient", () => {
  test("posts an onboarding URL request and parses the response", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({
        invalidFields: [],
        pspReference: "9115677600500127",
        redirectUrl: "https://hop-test.adyen.com/hop/view/?token=abc",
        resultCode: "Success",
      })
    );
    const client = new HopClient({ fetch, apiKey: "test-api-key" });
    const response = await client.getOnboardingUrl({
      accountHolderCode: "CODE_OF_ACCOUNT_HOLDER",
      returnUrl: "https://your.return-url.com/?submerchant=123",
    });

    expect(response.resultCode).toBe("Success");
    expect(response.pspReference).toBe("9115677600500127");
    expect(response.invalidFields).toEqual([]);
    expect(calls.length).toBe(1);
    const call = calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE_URL}/getOnboardingUrl`);
    expect(call.headers.get("X-API-Key")).toBe("test-api-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      accountHolderCode: "CODE_OF_ACCOUNT_HOLDER",
      returnUrl: "https://your.return-url.com/?submerchant=123",
    });
  });

  test("uses basic auth when username and password are configured", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ pspReference: "8315748692943050", redirectUrl: "https://hop-test.adyen.com/hop/pci/?token=abc" })
    );
    const client = createHopClient({
      fetch,
      username: "ws@MarketPlace.YOUR_PLATFORM_ACCOUNT",
      password: "secret",
      baseUrl: BASE_URL,
    });
    const response = await client.getPciQuestionnaireUrl({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });

    expect(response.pspReference).toBe("8315748692943050");
    const call = calls[0]!;
    expect(call.url).toBe(`${BASE_URL}/getPciQuestionnaireUrl`);
    expect(call.headers.get("Authorization")).toBe(
      `Basic ${btoa("ws@MarketPlace.YOUR_PLATFORM_ACCOUNT:secret")}`
    );
    expect(call.headers.get("X-API-Key")).toBeNull();
  });

  test("retries on 503 and succeeds on a later attempt", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return jsonResponse({ status: 503, message: "Service Unavailable" }, 503);
      }
      return jsonResponse({ resultCode: "Success", redirectUrl: "https://hop-test.adyen.com/hop/view/?token=xyz" });
    });
    const client = new HopClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const response = await client.getOnboardingUrl({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });

    expect(response.resultCode).toBe("Success");
    expect(calls.length).toBe(2);
  });

  test("honors Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return jsonResponse({ status: 429, message: "Too Many Requests" }, 429, { "Retry-After": "1" });
      }
      return jsonResponse({ resultCode: "Success" });
    });
    const client = new HopClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const response = await client.getPciQuestionnaireUrl({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });
    const elapsed = Date.now() - started;

    expect(response.resultCode).toBe("Success");
    expect(calls.length).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("throws ApiError with status and body on a 422 response", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ errorCode: "000", errorType: "validation", message: "Invalid account holder", status: 422 }, 422)
    );
    const client = new HopClient({ fetch, maxRetries: 0 });
    const error = await client
      .getOnboardingUrl({ accountHolderCode: "BAD" })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as { message?: string }).message).toBe("Invalid account holder");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new HopClient({ fetch, headers: { "X-Evil": "value\r\nInjected: 1" } });
    await expect(client.getOnboardingUrl({ accountHolderCode: "CODE" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("blocks a base URL with an unsupported protocol", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new HopClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.getPciQuestionnaireUrl({ accountHolderCode: "CODE" })).rejects.toThrow(
      "Unsupported protocol: file:"
    );
  });

  test("raises ApiError on malformed JSON from a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new HopClient({ fetch, maxRetries: 0 });
    const error = await client
      .getOnboardingUrl({ accountHolderCode: "CODE" })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });

  test("aborts the request when the caller signal fires", async () => {
    const controller = new AbortController();
    const client = new HopClient({ fetch: abortableFetch(), maxRetries: 0 });
    const pending = client.getOnboardingUrl({ accountHolderCode: "CODE" }, controller.signal);
    controller.abort();
    const error = await pending.then(() => null).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI endpoint with method, path, schema and handler", () => {
    const summary = MCP_TOOLS.map((tool) => ({
      name: tool.name,
      method: tool.method,
      path: tool.path,
      hasSchema: typeof tool.inputSchema.safeParse === "function",
      hasHandler: typeof tool.handler === "function",
    }));
    expect(summary).toEqual([
      { name: "getOnboardingUrl", method: "POST", path: "/getOnboardingUrl", hasSchema: true, hasHandler: true },
      {
        name: "getPciQuestionnaireUrl",
        method: "POST",
        path: "/getPciQuestionnaireUrl",
        hasSchema: true,
        hasHandler: true,
      },
    ]);
  });

  test("strict schemas reject unknown fields and missing required values", () => {
    const onboardingTool = MCP_TOOLS.find((tool) => tool.name === "getOnboardingUrl")!;
    expect(onboardingTool.inputSchema.safeParse({ accountHolderCode: "CODE", unexpected: true }).success).toBe(false);
    expect(onboardingTool.inputSchema.safeParse({}).success).toBe(false);
    expect(onboardingTool.inputSchema.safeParse({ accountHolderCode: "" }).success).toBe(false);
    expect(
      onboardingTool.inputSchema.safeParse({ accountHolderCode: "CODE", returnUrl: "x".repeat(501) }).success
    ).toBe(false);
    expect(
      onboardingTool.inputSchema.safeParse({
        accountHolderCode: "CODE",
        collectInformation: { bankDetails: true, bogusCheck: false },
      }).success
    ).toBe(false);
    expect(
      onboardingTool.inputSchema.safeParse({
        accountHolderCode: "CODE",
        shopperLocale: "pt-BR",
        showPages: { welcomePage: true, checksOverviewPage: false },
        collectInformation: { pciQuestionnaire: true },
      }).success
    ).toBe(true);
  });

  test("handler executes the SDK call against the mock transport", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ pspReference: "8315748692943050", resultCode: "Success" })
    );
    const tools = createMcpTools(new HopClient({ fetch }));
    const pciTool = tools.find((tool) => tool.name === "getPciQuestionnaireUrl")!;
    const result = await pciTool.handler({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });

    expect((result as { resultCode?: string }).resultCode).toBe("Success");
    expect(calls[0]!.url).toBe(`${BASE_URL}/getPciQuestionnaireUrl`);
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual({ accountHolderCode: "CODE_OF_ACCOUNT_HOLDER" });
  });

  test("callTool returns an error result for invalid input and a text result for success", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ resultCode: "Success", redirectUrl: "https://hop.example" }));
    const server = createMcpServer({ fetch });

    const invalid = await server.call("getOnboardingUrl", { accountHolderCode: "" });
    expect(invalid.isError).toBe(true);

    const unknown = await server.call("doesNotExist", {});
    expect(unknown.isError).toBe(true);

    const ok = await callTool(server.tools, "getOnboardingUrl", { accountHolderCode: "CODE" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]!.text)).toEqual({
      resultCode: "Success",
      redirectUrl: "https://hop.example",
    });
  });

  test("callTool surfaces transport failures as error results", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ message: "Forbidden", status: 403 }, 403));
    const server = createMcpServer({ fetch, maxRetries: 0 });
    const result = await server.call("getPciQuestionnaireUrl", { accountHolderCode: "CODE" });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toBe("HTTP 403");
  });
});
