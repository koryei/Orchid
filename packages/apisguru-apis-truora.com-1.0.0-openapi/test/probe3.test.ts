import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import spec from "../../../specs/valid/apisguru-apis-truora.com-1.0.0-openapi.json";

interface SecurityScheme {
  type?: string;
  in?: string;
  name?: string;
}

interface SpecShape {
  servers?: { url?: string }[];
  security?: Record<string, unknown>[];
  components?: { securitySchemes?: Record<string, SecurityScheme> };
}

const doc = spec as unknown as SpecShape;

function capture(): { fetch: FetchLike; seen: { url: string; headers: Headers }[] } {
  const seen: { url: string; headers: Headers }[] = [];
  const fetch: FetchLike = async (input, init) => {
    seen.push({
      url: input instanceof Request ? input.url : String(input),
      headers: new Headers(init?.headers),
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch, seen };
}

describe("authentication and base URL follow the specification", () => {
  test("the default base URL is the first server of the document", () => {
    const expected = doc.servers?.[0]?.url ?? "";
    expect(expected).toBe("https://api.truora.com");
    expect(new OrchidClient().baseUrl).toBe(expected);
  });

  test("the API key is sent in the header declared by the security scheme", () => {
    const scheme = doc.components?.securitySchemes?.["api-key"];
    expect(scheme?.type).toBe("apiKey");
    expect(scheme?.in).toBe("header");
    const headerName = scheme?.name ?? "";
    expect(headerName).toBe("Truora-API-Key");

    const { fetch, seen } = capture();
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    return client.listHooks().then(() => {
      expect(seen[0]?.headers.get(headerName)).toBe("key-123");
      expect(new URL(seen[0]?.url ?? "").origin).toBe("https://api.truora.com");
    });
  });

  test("the security requirement is applied to every MCP call through the client", async () => {
    const { fetch, seen } = capture();
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "key-456" }));
    await server.callTool("list_reports", {});
    expect(seen[0]?.headers.get("Truora-API-Key")).toBe("key-456");
  });

  test("no credentials are embedded in the specification server URLs", () => {
    for (const server of doc.servers ?? []) {
      const url = new URL(server.url ?? "");
      expect(url.username).toBe("");
      expect(url.password).toBe("");
    }
  });
});
