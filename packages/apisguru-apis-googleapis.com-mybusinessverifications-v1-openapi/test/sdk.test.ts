import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
  ApiError,
  MyBusinessVerificationsClient,
  SDK_ENDPOINTS,
  type FetchVerificationOptionsResponse,
  type ListVerificationsResponse,
  type VoiceOfMerchantState,
} from "../src/client";
import { MCP_TOOLS, callMcpTool, createMcpServer } from "../src/mcp";

interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let mcp: ReturnType<typeof createMcpServer>;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({ method: request.method, path: url.pathname, query: url.searchParams, body });

      if (url.pathname === "/v1/locations/111:fetchVerificationOptions") {
        const payload: FetchVerificationOptionsResponse = {
          options: [
            { verificationMethod: "EMAIL", emailData: { user: "owner", domain: "example.com" } },
            { verificationMethod: "PHONE_CALL", phoneNumber: "+15550100" },
          ],
        };
        return jsonResponse(payload);
      }
      if (url.pathname === "/v1/locations/111/VoiceOfMerchantState") {
        const payload: VoiceOfMerchantState = {
          hasVoiceOfMerchant: true,
          hasBusinessAuthority: true,
          verify: { hasPendingVerification: false },
        };
        return jsonResponse(payload);
      }
      if (url.pathname === "/v1/locations/111/verifications/222:complete") {
        return jsonResponse({
          verification: { name: "locations/111/verifications/222", state: "COMPLETED", method: "EMAIL" },
        });
      }
      if (url.pathname === "/v1/locations/111:verify") {
        return jsonResponse({
          verification: { name: "locations/111/verifications/333", state: "PENDING", method: "ADDRESS" },
        });
      }
      if (url.pathname === "/v1/locations/111/verifications") {
        const payload: ListVerificationsResponse = {
          verifications: [{ name: "locations/111/verifications/222", state: "COMPLETED" }],
          nextPageToken: "next-token",
        };
        return jsonResponse(payload);
      }
      if (url.pathname === "/v1/locations/boom/VoiceOfMerchantState") {
        return jsonResponse({ error: { code: 404, message: "Location not found" } }, 404);
      }
      return jsonResponse({ error: { code: 404, message: `Unhandled ${url.pathname}` } }, 404);
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
  mcp = createMcpServer({ baseUrl });
});

afterAll(() => {
  server.stop(true);
});

function client(): MyBusinessVerificationsClient {
  return new MyBusinessVerificationsClient({ baseUrl, apiKey: "test-key" });
}

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "POST /v1/{location}:fetchVerificationOptions",
      "GET /v1/{name}/VoiceOfMerchantState",
      "POST /v1/{name}:complete",
      "POST /v1/{name}:verify",
      "GET /v1/{parent}/verifications",
    ]);
  });

  test("fetchVerificationOptions posts JSON with the language code", async () => {
    recorded.length = 0;
    const response = await client().fetchVerificationOptions("locations/111", { languageCode: "en-US" });
    expect(response.options?.length).toBe(2);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.path).toBe("/v1/locations/111:fetchVerificationOptions");
    expect(recorded[0]?.query.get("key")).toBe("test-key");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ languageCode: "en-US" });
  });

  test("getVoiceOfMerchantState issues a GET with query parameters", async () => {
    recorded.length = 0;
    const state = await client().getVoiceOfMerchantState("locations/111", {
      query: { prettyPrint: true, fields: "hasVoiceOfMerchant" },
    });
    expect(state.hasVoiceOfMerchant).toBe(true);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/v1/locations/111/VoiceOfMerchantState");
    expect(recorded[0]?.query.get("prettyPrint")).toBe("true");
    expect(recorded[0]?.query.get("fields")).toBe("hasVoiceOfMerchant");
  });

  test("completeVerification sends the PIN and returns the completed verification", async () => {
    recorded.length = 0;
    const response = await client().completeVerification("locations/111/verifications/222", { pin: "123456" });
    expect(response.verification?.state).toBe("COMPLETED");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ pin: "123456" });
  });

  test("verifyLocation sends the verification method", async () => {
    recorded.length = 0;
    const response = await client().verifyLocation("locations/111", {
      method: "ADDRESS",
      mailerContact: "Dana Scully",
    });
    expect(response.verification?.state).toBe("PENDING");
    expect(recorded[0]?.path).toBe("/v1/locations/111:verify");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ method: "ADDRESS", mailerContact: "Dana Scully" });
  });

  test("listVerifications forwards pagination parameters", async () => {
    recorded.length = 0;
    const response = await client().listVerifications("locations/111", { pageSize: 25, pageToken: "token-2" });
    expect(response.nextPageToken).toBe("next-token");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.query.get("pageSize")).toBe("25");
    expect(recorded[0]?.query.get("pageToken")).toBe("token-2");
  });

  test("non 2xx responses raise ApiError with status and body", async () => {
    const failing = client();
    await expect(failing.getVoiceOfMerchantState("locations/boom")).rejects.toBeInstanceOf(ApiError);
    try {
      await failing.getVoiceOfMerchantState("locations/boom");
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toContain("Location not found");
    }
  });

  test("AbortSignal is forwarded to fetch", async () => {
    const controller = new AbortController();
    let seen: AbortSignal | undefined;
    const spyClient = new MyBusinessVerificationsClient({
      baseUrl,
      fetch: (input, init) => {
        seen = init?.signal ?? undefined;
        return fetch(input, init);
      },
    });
    await spyClient.getVoiceOfMerchantState("locations/111", { signal: controller.signal });
    expect(seen).toBe(controller.signal);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
    }
  });

  test("fetchVerificationOptions tool handler returns structured options", async () => {
    const result = await mcp.callTool("mybusinessverifications_locations_fetchVerificationOptions", {
      location: "locations/111",
      languageCode: "en-US",
    });
    expect(result.content[0]?.type).toBe("text");
    const structured = result.structuredContent as FetchVerificationOptionsResponse;
    expect(structured.options?.[0]?.verificationMethod).toBe("EMAIL");
  });

  test("getVoiceOfMerchantState tool handler returns the merchant state", async () => {
    const result = await mcp.callTool("mybusinessverifications_locations_getVoiceOfMerchantState", {
      name: "locations/111",
    });
    const structured = result.structuredContent as VoiceOfMerchantState;
    expect(structured.hasBusinessAuthority).toBe(true);
  });

  test("completeVerification tool handler returns the completed verification", async () => {
    const result = await mcp.callTool("mybusinessverifications_locations_verifications_complete", {
      name: "locations/111/verifications/222",
      pin: "123456",
    });
    const structured = result.structuredContent as { verification: { state: string } };
    expect(structured.verification.state).toBe("COMPLETED");
  });

  test("verifyLocation tool handler starts a verification", async () => {
    const result = await mcp.callTool("mybusinessverifications_locations_verify", {
      name: "locations/111",
      method: "ADDRESS",
    });
    const structured = result.structuredContent as { verification: { state: string } };
    expect(structured.verification.state).toBe("PENDING");
  });

  test("listVerifications tool handler returns verifications and page token", async () => {
    const result = await mcp.callTool("mybusinessverifications_locations_verifications_list", {
      parent: "locations/111",
      pageSize: 10,
    });
    const structured = result.structuredContent as ListVerificationsResponse;
    expect(structured.verifications?.length).toBe(1);
    expect(structured.nextPageToken).toBe("next-token");
  });

  test("unknown tool names and invalid inputs are rejected", async () => {
    await expect(callMcpTool("does_not_exist", {})).rejects.toThrow("Unknown MCP tool");
    await expect(mcp.callTool("does_not_exist", {})).rejects.toThrow("Unknown MCP tool");
    await expect(mcp.callTool("mybusinessverifications_locations_verify", { name: "locations/111" })).rejects.toThrow(
      "Invalid input"
    );
    await expect(
      mcp.callTool("mybusinessverifications_locations_verify", { name: "locations/111", method: "CARRIER_PIGEON" })
    ).rejects.toThrow("Invalid input");
  });
});
