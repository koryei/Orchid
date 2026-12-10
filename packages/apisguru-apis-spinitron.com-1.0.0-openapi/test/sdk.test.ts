import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SpinitronClient, createClient } from "../src/client.js";
import {
  CreateSpinInput,
  GetPersonaInput,
  MCP_TOOLS,
  createCreateSpinTool,
  createGetPersonasTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const PERSONA = {
  id: 2832,
  name: "Deftly-D",
  bio: "<p>Industrial and experimental music since 1991.</p>",
  email: "example@spinitron.com",
  image: "https://spinitron.com/images/Persona/28/2832-img_profile-original.jpg",
  since: 1991,
  website: "https://spinitron.com/example/doesnt/exist",
  _links: { self: { href: "https://spinitron.com/api/personas/2832" }, shows: [{ href: "https://spinitron.com/api/shows/4498" }] },
};

const SPIN = {
  id: 8017277,
  artist: "The Beatles",
  song: "Hey Bulldog",
  composer: "Lennon - McCartney",
  release: "All Together Now / Hey Bulldog",
  label: "Apple Records",
  genre: "Pop",
  duration: 199,
  playlist_id: 336722,
  start: "2018-03-30T13:07:08+0000",
  end: "2018-03-30T13:10:25+0000",
  timezone: "America/Chicago",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every Spinitron operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual(
      [
        "GET /personas",
        "GET /personas/{id}",
        "GET /playlists",
        "GET /playlists/{id}",
        "GET /shows",
        "GET /shows/{id}",
        "GET /spins",
        "GET /spins/{id}",
        "POST /spins",
      ].sort()
    );
    const mcpKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("create_spin")?.method).toBe("POST");
  });
});

describe("SpinitronClient", () => {
  test("lists personas with query parameters and bearer auth", async () => {
    const mock = makeFetch([jsonResponse({ items: [PERSONA], _meta: { totalCount: 1 } })]);
    const client = createClient({ fetch: mock.fetch, token: "secret" });
    const result = await client.getPersonas({ name: "Deftly-D", count: 5, page: 2, fields: ["name", "bio"] });

    expect(result.items?.[0]?.name).toBe("Deftly-D");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://spinitron.com");
    expect(url.pathname).toBe("/api/personas");
    expect(url.searchParams.get("name")).toBe("Deftly-D");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("fields")).toBe("name,bio");
  });

  test("fetches a single persona by id", async () => {
    const mock = makeFetch([jsonResponse(PERSONA)]);
    const client = new SpinitronClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const persona = await client.getPersona({ id: 2832 });

    expect(persona.id).toBe(2832);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/api/personas/2832");
  });

  test("lists playlists filtered by datetime range and show", async () => {
    const mock = makeFetch([jsonResponse({ items: [{ id: 219992, title: "Transworld Airwaves" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPlaylists({
      start: "2018-03-30T00:00:00Z",
      end: "2018-03-31T00:00:00Z",
      show_id: 4498,
    });

    expect(result.items?.[0]?.title).toBe("Transworld Airwaves");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/playlists");
    expect(url.searchParams.get("start")).toBe("2018-03-30T00:00:00Z");
    expect(url.searchParams.get("show_id")).toBe("4498");
  });

  test("lists shows and spins through the shared index envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ items: [{ id: 4498, title: "High Voltage Circumcision" }], _meta: { perPage: 20 } }),
      jsonResponse({ items: [SPIN] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const shows = await client.getShows({ page: 1 });
    const spins = await client.getSpins({ playlist_id: 336722 });

    expect(shows._meta?.perPage).toBe(20);
    expect(spins.items?.[0]?.artist).toBe("The Beatles");
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("playlist_id")).toBe("336722");
  });

  test("logs a spin with a form-encoded body", async () => {
    const mock = makeFetch([jsonResponse(SPIN, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const created = await client.createSpin({ artist: "The Beatles", song: "Hey Bulldog", duration: 199 });

    expect(created.id).toBe(8017277);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("artist")).toBe("The Beatles");
    expect(form.get("song")).toBe("Hey Bulldog");
    expect(form.get("duration")).toBe("199");
  });

  test("retries a 429 response honoring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SPIN),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const spin = await client.getSpin({ id: 8017277 });

    expect(spin.song).toBe("Hey Bulldog");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with validation details on a 422 without retrying", async () => {
    const mock = makeFetch([jsonResponse([{ field: "artist", message: "required" }], 422)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    let caught: unknown;
    try {
      await client.createSpin({ artist: "The Beatles", song: "Hey Bulldog" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(422);
    expect(apiError.validationErrors[0]?.field).toBe("artist");
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a spin without artist or song before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SPIN, 201)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.createSpin({ artist: "", song: "" })).rejects.toThrow("artist and song are required");
    expect(mock.calls.length).toBe(0);
  });

  test("throws ApiError when a successful response has malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPersona({ id: 1 })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-positive path id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PERSONA)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getPersona({ id: 0 })).rejects.toThrow("Invalid path id");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_personas handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ items: [PERSONA] })]);
    const tool = createGetPersonasTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: "Deftly-D", count: 1 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.items?.[0]?.id).toBe(2832);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("count")).toBe("1");
  });

  test("create_spin handler posts form data and returns the created spin", async () => {
    const mock = makeFetch([jsonResponse(SPIN, 201)]);
    const tool = createCreateSpinTool({ fetch: mock.fetch });
    const result = await tool.handler({ artist: "The Beatles", song: "Hey Bulldog", live: true });

    expect(result.playlist_id).toBe(336722);
    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.get("live")).toBe("true");
  });

  test("strict schemas reject empty strings and unknown properties", () => {
    expect(CreateSpinInput.safeParse({ artist: "", song: "x" }).success).toBe(false);
    expect(GetPersonaInput.safeParse({ id: 1, unexpected: true }).success).toBe(false);
    expect(GetPersonaInput.safeParse({ id: 1, fields: ["name"] }).success).toBe(true);
  });
});
