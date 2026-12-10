/** Stateful mock HTTP transport shared by the STS package tests. */

export interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export interface MockReply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

/** Records every request and replies through a caller-supplied queue. */
export function mockFetch(replies: MockReply[]) {
  const calls: Captured[] = [];
  let index = 0;
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const reply = replies[Math.min(index, replies.length - 1)] ?? {};
    index += 1;
    return new Response(reply.body ?? "", {
      status: reply.status ?? 200,
      headers: reply.headers,
    });
  }) as unknown as typeof globalThis.fetch;
  return { calls, fetchImpl };
}
