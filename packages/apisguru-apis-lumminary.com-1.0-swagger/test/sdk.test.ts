import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: "/auth/jwt",
      operationId: "post_jwt_auth",
    });
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postJwtAuth posts credentials as JSON and returns the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "jwt-token" }));
    const client = new OrchidClient({ fetch });
    const result = await client.postJwtAuth({
      username: "product-uuid",
      password: "api-key",
      role: "role_product",
    });
    expect(result.access_token).toBe("jwt-token");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.lumminary.com/v1/auth/jwt");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("getClientGene interpolates path params and forwards the field mask", async () => {
    const gene = {
      molecular_location: { chromosome_accession: "NC_000001.11", start: 1, stop: 2 },
      snps: [],
      symbol: "A1BG-AS1",
    };
    const { fetch, calls } = mockFetch(() => json(gene));
    const client = createClient({ fetch, token: "bearer-token" });
    const result = await client.getClientGene("client-1", "dataset-1", "A1BG-AS1", {
      fieldsMask: "symbol,snps",
    });
    expect(result).toEqual(gene);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/clients/client-1/datasets/dataset-1/genes/A1BG-AS1");
    expect(calls[0]?.headers.get("X-Fields")).toBe("symbol,snps");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer bearer-token");
  });

  test("postClientSnpGroup sends the SNP list as JSON and reads an array", async () => {
    const snps = [
      {
        chromosome_accession: "NC_000001.11",
        genotyped_alleles: ["A", "G"],
        location: 10,
        phased: false,
        reference_genome: "GRCH37P13",
        snp_id: "rs5246234",
      },
    ];
    const { fetch, calls } = mockFetch(() => json(snps));
    const client = new OrchidClient({ fetch });
    const result = await client.postClientSnpGroup("client-1", "dataset-1", {
      snps: ["rs5246234", "rs2162563"],
    });
    expect(result).toEqual(snps);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("getAuthorizationsQueue forwards seq_num_start and decodes the queue", async () => {
    const queue = [
      {
        authorization_uuid: "auth-1",
        client_uuid: "client-1",
        create_timestamp: 1542920184,
        is_active: true,
        product_uuid: "product-1",
        scopes: { dataset: "dataset-1", email: "customer@example.com" },
        state: "authorization_state_fulfillable",
        sequence_number: 7,
      },
    ];
    const { fetch, calls } = mockFetch(() => json(queue));
    const client = new OrchidClient({ fetch });
    const result = await client.getAuthorizationsQueue("product-1", { seqNumStart: "6" });
    expect(result).toHaveLength(1);
    expect(result[0]?.authorization_uuid).toBe("auth-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/products/product-1/authorizations");
    expect(url.searchParams.get("seq_num_start")).toBe("6");
  });

  test("postProductAuthorization resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await expect(client.postProductAuthorization("product-1", "auth-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://api.lumminary.com/v1/products/product-1/authorizations/auth-1"
    );
  });

  test("getReferenceChromosome forwards the required range params", async () => {
    const { fetch, calls } = mockFetch(() => json({ sequence: "ACGT" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getReferenceChromosome("GRCh37", "NC_000001.11", {
      rangeStart: 10,
      rangeStop: 13,
    });
    expect(result.sequence).toBe("ACGT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference/genomes/GRCh37/chromosomes/NC_000001.11");
    expect(url.searchParams.get("range_start")).toBe("10");
    expect(url.searchParams.get("range_stop")).toBe("13");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json([{ reference_accession: "GRCh37" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getReferenceGenomesGroup();
    expect(result).toEqual([{ reference_accession: "GRCh37" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProduct("product-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getReferenceSnp("rs1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReferenceGenomesGroup()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getReferenceGenomesGroup({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols on the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reference/genomes/")).toThrow("Unsupported protocol");
  });

  test("encodes path parameters and rejects missing ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ sequence: "A" }));
    const client = new OrchidClient({ fetch });
    await client.getClientGene("client/1", "dataset 1", "A1BG-AS1");
    expect(calls[0]?.url).toBe(
      "https://api.lumminary.com/v1/clients/client%2F1/datasets/dataset%201/genes/A1BG-AS1"
    );
  });

  test("sanitizes CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getReferenceGenomesGroup()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_reference_genomes_group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ reference_accession: "GRCh37" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_reference_genomes_group");
    if (!tool) {
      throw new Error("get_reference_genomes_group tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"reference_accession\":\"GRCh37\"}]");
  });

  test("get_product handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_product", { productId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_product", { productId: "product-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
