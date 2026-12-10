import { describe, expect, it } from "bun:test";
import {
  CognitoIdpApiError,
  CognitoIdpClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (request: CapturedRequest, attempt: number) => Response;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request: CapturedRequest = {
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(request);
    return responder(request, calls.length);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function abortableFetch(): typeof globalThis.fetch {
  const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => reject(new Error("aborted"));
      if (signal?.aborted === true) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail);
    });
  return impl as typeof globalThis.fetch;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

const BASE = "https://cognito-idp.us-east-1.amazonaws.com";
const CLIENT_ID = "1h57kf5cpq17m0eml12EXAMPLE";

describe("SDK_ENDPOINTS", () => {
  it("exposes one POST endpoint per operation with X-Amz-Target paths", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(
        `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`
      );
    }
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(operationIds).size).toBe(operationIds.length);
    expect(operationIds).toContain("SignUp");
    expect(operationIds).toContain("AdminInitiateAuth");
  });
});

describe("CognitoIdpClient", () => {
  it("posts to the service root with the target header and JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ UserConfirmed: true, UserSub: "sub-1" })
    );
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch });
    const result = await client.signUp({
      ClientId: CLIENT_ID,
      Username: "alice",
      Password: "S3cret!",
    });

    expect(result).toEqual({ UserConfirmed: true, UserSub: "sub-1" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe(`${BASE}/`);
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.SignUp`);
    expect(call?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      ClientId: CLIENT_ID,
      Username: "alice",
      Password: "S3cret!",
    });
  });

  it("appends spec query parameters for paginated operations", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ Users: [] }));
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch });
    await client.listUsers({ UserPoolId: "us-east-1_abc", Limit: 10, PaginationToken: "tok" });

    expect(calls[0]?.url).toBe(`${BASE}/?Limit=10&PaginationToken=tok`);
  });

  it("throws a typed error carrying status and AWS error code", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ __type: "UserNotFoundException", message: "no such user" }, 400)
    );
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch, maxRetries: 0 });

    const failure = client.adminGetUser({ UserPoolId: "us-east-1_abc", Username: "ghost" });
    await expect(failure).rejects.toBeInstanceOf(CognitoIdpApiError);
    await failure.catch((error: CognitoIdpApiError) => {
      expect(error.status).toBe(400);
      expect(error.code).toBe("UserNotFoundException");
    });
  });

  it("retries throttled requests honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_request, attempt) =>
      attempt === 1
        ? jsonResponse({ __type: "TooManyRequestsException" }, 429, { "Retry-After": "0" })
        : jsonResponse({ UserPool: { Id: "us-east-1_abc" } })
    );
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch, maxRetries: 1 });
    const result = await client.describeUserPool({ UserPoolId: "us-east-1_abc" });

    expect(result).toEqual({ UserPool: { Id: "us-east-1_abc" } });
    expect(calls).toHaveLength(2);
  });

  it("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ __type: "InvalidParameterException" }, 400));
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch, maxRetries: 3 });
    await expect(client.createGroup({ GroupName: "g", UserPoolId: "us-east-1_abc" })).rejects.toBeInstanceOf(
      CognitoIdpApiError
    );
    expect(calls).toHaveLength(1);
  });

  it("honours an aborted signal", async () => {
    const controller = new AbortController();
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch: abortableFetch(), maxRetries: 0 });
    const pending = client.getUser({ AccessToken: "token" }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  it("defaults to the us-east-1 endpoint", () => {
    const client = new CognitoIdpClient({ fetch: globalThis.fetch });
    expect(client.endpoint).toBe(DEFAULT_BASE_URL);
    expect(client.buildUrl("/#X-Amz-Target=AWSCognitoIdentityProviderService.GetUser")).toBe(
      `${DEFAULT_BASE_URL}/#X-Amz-Target=AWSCognitoIdentityProviderService.GetUser`
    );
  });
});

describe("MCP server", () => {
  it("registers one tool per SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("POST");
      expect(tool.path.startsWith("/#X-Amz-Target=")).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(listTools()).toHaveLength(MCP_TOOLS.length);
    expect(findTool("InitiateAuth")?.name).toBe("InitiateAuth");
    expect(findTool("Nope")).toBeUndefined();
  });

  it("validates input with the strict Zod schema before calling the API", async () => {
    const tool = findTool("AdminGetUser");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ UserPoolId: "not a pool", Username: "alice" });
    expect(parsed?.success).toBe(false);

    const { fetch, calls } = mockFetch(() => jsonResponse({ Username: "alice" }));
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch });
    await expect(
      callTool("AdminGetUser", { UserPoolId: "bad", Username: "alice" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown properties", () => {
    const tool = findTool("GetUser");
    expect(tool?.inputSchema.safeParse({ AccessToken: "t", extra: 1 }).success).toBe(false);
  });

  it("executes the tool handler against the SDK client", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ AuthenticationResult: { AccessToken: "access", ExpiresIn: 3600 } })
    );
    const client = new CognitoIdpClient({ baseUrl: BASE, fetch });
    const result = await callTool(
      "InitiateAuth",
      { AuthFlow: "USER_PASSWORD_AUTH", ClientId: CLIENT_ID, AuthParameters: { USERNAME: "alice" } },
      client
    );

    expect(result).toEqual({ AuthenticationResult: { AccessToken: "access", ExpiresIn: 3600 } });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.InitiateAuth`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: CLIENT_ID,
      AuthParameters: { USERNAME: "alice" },
    });
  });

  it("throws for an unknown tool name", async () => {
    await expect(callTool("DoesNotExist", {})).rejects.toThrow("Unknown MCP tool");
  });
});
