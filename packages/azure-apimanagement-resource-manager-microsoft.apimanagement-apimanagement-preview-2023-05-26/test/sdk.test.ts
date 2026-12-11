import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  DEFAULT_API_VERSION,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ValidatePoliciesInput,
  createValidatePoliciesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
  authorization: string | null;
  contentType: string | null;
}

const SERVICE_URL =
  "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/validatePolicies";

const SAMPLE_RESULT = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/policyRestrictions/validation-1",
  status: "Succeeded",
  started: "2023-05-01T00:00:00Z",
  updated: "2023-05-01T00:00:05Z",
  resultInfo: { code: "ValidationPassed", message: "All policies are valid", details: null },
};

function startServer(
  handlerFor: (call: RecordedCall) => Response
): { server: ReturnType<typeof Bun.serve>; calls: RecordedCall[]; baseUrl: string } {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const bodyText = request.method === "GET" ? null : await request.text();
      const call: RecordedCall = {
        url: url.toString(),
        method: request.method,
        body: bodyText && bodyText.length > 0 ? bodyText : null,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      };
      calls.push(call);
      return handlerFor(call);
    },
  });
  return { server, calls, baseUrl: `http://127.0.0.1:${server.port}` };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST validatePolicies", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toContain("/validatePolicies");
    expect(endpoint?.operationId).toBe("PolicyRestrictionValidations_ByService");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === endpoint?.path);
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("validate_policies")?.operationId).toBe("PolicyRestrictionValidations_ByService");
  });
});

describe("ApiManagementClient", () => {
  test("POSTs to the validatePolicies path with api-version and bearer token", async () => {
    const mock = startServer(() => jsonResponse(SAMPLE_RESULT));
    try {
      const client = createClient({
        baseUrl: mock.baseUrl,
        accessToken: "token-1",
        fetch: globalThis.fetch,
      });
      const result = await client.validatePolicies({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
        body: { policyIds: ["policy-1"] },
      });

      expect(result.status).toBe("Succeeded");
      const call = mock.calls[0];
      expect(call).toBeDefined();
      expect(call?.method).toBe("POST");
      const url = new URL(call?.url ?? "");
      expect(url.pathname).toContain("/subscriptions/sub-1/resourceGroups/rg-1");
      expect(url.pathname.endsWith("/service/svc-1/validatePolicies")).toBe(true);
      expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
      expect(call?.authorization).toBe("Bearer token-1");
      expect(call?.contentType).toBe("application/json");
      expect(JSON.parse(call?.body ?? "{}")).toEqual({ policyIds: ["policy-1"] });
    } finally {
      mock.server.stop(true);
    }
  });

  test("honors an explicit apiVersion and an async token provider", async () => {
    const mock = startServer(() => jsonResponse(SAMPLE_RESULT));
    try {
      const client = new ApiManagementClient({
        baseUrl: mock.baseUrl,
        accessToken: async () => "token-async",
      });
      await client.validatePolicies({
        subscriptionId: "sub-2",
        resourceGroupName: "rg-2",
        serviceName: "svc-2",
        apiVersion: "2024-01-01",
      });

      const url = new URL(mock.calls[0]?.url ?? "");
      expect(url.searchParams.get("api-version")).toBe("2024-01-01");
      expect(mock.calls[0]?.authorization).toBe("Bearer token-async");
      expect(mock.calls[0]?.body).toBeNull();
      expect(mock.calls[0]?.contentType).toBeNull();
    } finally {
      mock.server.stop(true);
    }
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    let hits = 0;
    const mock = startServer(() => {
      hits += 1;
      if (hits === 1) {
        return jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" });
      }
      return jsonResponse(SAMPLE_RESULT);
    });
    try {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const result = await client.validatePolicies({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serviceName: "svc-1",
      });
      expect(result.status).toBe("Succeeded");
      expect(mock.calls.length).toBe(2);
    } finally {
      mock.server.stop(true);
    }
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = startServer(() => jsonResponse({ error: { code: "Unavailable" } }, 503));
    try {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
      await expect(
        client.validatePolicies({
          subscriptionId: "sub-1",
          resourceGroupName: "rg-1",
          serviceName: "svc-1",
        })
      ).rejects.toBeInstanceOf(ApiError);
      expect(mock.calls.length).toBe(3);
    } finally {
      mock.server.stop(true);
    }
  });

  test("throws ApiError without retrying on a 400 response", async () => {
    const mock = startServer(() =>
      jsonResponse({ error: { code: "BadRequest", message: "invalid" } }, 400)
    );
    try {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      await expect(
        client.validatePolicies({
          subscriptionId: "sub-1",
          resourceGroupName: "rg-1",
          serviceName: "svc-1",
        })
      ).rejects.toBeInstanceOf(ApiError);
      expect(mock.calls.length).toBe(1);
    } finally {
      mock.server.stop(true);
    }
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = startServer(() => rawResponse("{not json"));
    try {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      await expect(
        client.validatePolicies({
          subscriptionId: "sub-1",
          resourceGroupName: "rg-1",
          serviceName: "svc-1",
        })
      ).rejects.toBeInstanceOf(ApiError);
    } finally {
      mock.server.stop(true);
    }
  });

  test("rejects path traversal and missing path parameters before requesting", async () => {
    const mock = startServer(() => jsonResponse(SAMPLE_RESULT));
    try {
      const client = createClient({ baseUrl: mock.baseUrl });
      await expect(
        client.validatePolicies({
          subscriptionId: "sub-1",
          resourceGroupName: "../escaped",
          serviceName: "svc-1",
        })
      ).rejects.toThrow("Invalid characters in resourceGroupName");
      await expect(
        client.validatePolicies({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "" })
      ).rejects.toThrow("serviceName is required");
      expect(mock.calls.length).toBe(0);
    } finally {
      mock.server.stop(true);
    }
  });
});

describe("MCP tool handlers", () => {
  test("validate_policies handler validates input and calls the SDK client", async () => {
    const mock = startServer(() => jsonResponse(SAMPLE_RESULT));
    try {
      const tool = createValidatePoliciesTool({ baseUrl: mock.baseUrl, accessToken: "tok" });
      const parsed = tool.inputSchema.safeParse({
        subscriptionId: "sub-9",
        resourceGroupName: "rg-9",
        serviceName: "svc-9",
      });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;

      const result = await tool.handler(parsed.data);
      expect(result.resultInfo?.code).toBe("ValidationPassed");
      expect(mock.calls.length).toBe(1);
      const url = new URL(mock.calls[0]?.url ?? "");
      expect(url.pathname).toContain("/subscriptions/sub-9/resourceGroups/rg-9");
    } finally {
      mock.server.stop(true);
    }
  });

  test("validate_policies schema rejects empty and unknown fields", () => {
    expect(ValidatePoliciesInput.safeParse({ subscriptionId: "", resourceGroupName: "rg", serviceName: "s" }).success).toBe(false);
    expect(
      ValidatePoliciesInput.safeParse({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serviceName: "s",
        unexpected: true,
      }).success
    ).toBe(false);
  });
});
