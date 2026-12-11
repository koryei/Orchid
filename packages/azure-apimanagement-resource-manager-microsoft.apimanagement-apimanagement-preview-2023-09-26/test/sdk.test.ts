import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, ValidatePoliciesInput, createValidatePoliciesTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  method: string;
  url: string;
  body: string;
}

interface MockServer {
  baseUrl: string;
  calls: RecordedCall[];
  stop: () => void;
}

type Responder = (call: RecordedCall, index: number) => Response;

const servers: MockServer[] = [];

function startServer(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const body = await request.text();
      const call: RecordedCall = { method: request.method, url: request.url, body };
      calls.push(call);
      return responder(call, calls.length - 1);
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PARAMS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const RESULT = {
  id: "/subscriptions/x/providers/Microsoft.ApiManagement/locations/westus/operationResults/abc",
  status: "Succeeded",
  started: "2023-09-01T00:00:00Z",
  updated: "2023-09-01T00:00:05Z",
};

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST validatePolicies", () => {
    const path =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/validatePolicies";
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.path).toBe(path);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PolicyRestrictionValidations_ByService");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === path);
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("validate_service_policies")?.path).toBe(path);
  });
});

describe("ApiManagementClient", () => {
  test("posts to the expanded resource path with the api-version query", async () => {
    const mock = startServer(() => json(RESULT));
    const client = createClient({ baseUrl: mock.baseUrl, headers: { Authorization: "Bearer token" } });
    const outcome = await client.validatePolicies({ ...PARAMS, body: { policies: [] } });

    expect(outcome.status).toBe(200);
    expect(outcome.result?.status).toBe("Succeeded");

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${PARAMS.subscriptionId}/resourceGroups/${PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${PARAMS.serviceName}/validatePolicies`
    );
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
    expect(call?.body).toBe(JSON.stringify({ policies: [] }));
  });

  test("returns the accepted long running operation location on 202", async () => {
    const mock = startServer(() =>
      new Response(null, { status: 202, headers: { location: "https://management.azure.com/operations/1" } })
    );
    const client = new ApiManagementClient({ baseUrl: mock.baseUrl });
    const outcome = await client.validatePolicies(PARAMS);

    expect(outcome.accepted).toBe(true);
    expect(outcome.location).toBe("https://management.azure.com/operations/1");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = startServer((_call, index) =>
      index === 0 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(RESULT)
    );
    const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
    const outcome = await client.validatePolicies(PARAMS);

    expect(outcome.result?.status).toBe("Succeeded");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with the parsed error payload on 400", async () => {
    const mock = startServer(() => json({ error: { code: "BadRequest", message: "invalid policy" } }, 400));
    const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.validatePolicies(PARAMS);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.message).toContain("invalid policy");
    expect(mock.calls.length).toBe(1);
  });

  test("rejects path traversal segments before issuing a request", async () => {
    const mock = startServer(() => json(RESULT));
    const client = createClient({ baseUrl: mock.baseUrl });

    await expect(client.validatePolicies({ ...PARAMS, serviceName: "../../secrets" })).rejects.toThrow(
      "path traversal"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("validate_service_policies handler validates input and calls the SDK client", async () => {
    const mock = startServer(() => json(RESULT));
    const tool = createValidatePoliciesTool({ baseUrl: mock.baseUrl });
    const parsed = tool.inputSchema.safeParse(PARAMS);
    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      return;
    }

    const outcome = await tool.handler(parsed.data);
    expect(outcome.result?.id).toContain("operationResults");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2023-09-01-preview");
  });

  test("validate_service_policies schema rejects unknown properties", () => {
    expect(ValidatePoliciesInput.safeParse({ ...PARAMS, unexpected: true }).success).toBe(false);
    expect(ValidatePoliciesInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });
});
