/** Stateful Bun.serve mock whose behaviour changes on every request. */

/** One scripted response of the mock server. */
export type Behaviour =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status: number; text: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang"; ms: number };

/** One recorded request. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Computes a behaviour from live request state; `undefined` falls back to the script. */
export type BehaviourHandler = (hit: Hit, index: number) => Behaviour | undefined;

/** Options of {@link MockServer}. */
export interface MockServerOptions {
  script?: Behaviour[];
  fallback?: Behaviour;
  handler?: BehaviourHandler;
}

interface ServerHandle {
  stop(force?: boolean): unknown;
  readonly port?: number;
}

const OK: Behaviour = { kind: "json", status: 200, body: { status: "available" } };

/** A local HTTP server replaying a script of chaos behaviours per request. */
export class MockServer {
  readonly hits: Hit[] = [];
  private readonly script: Behaviour[];
  private readonly fallback: Behaviour;
  private readonly handler: BehaviourHandler | undefined;
  private cursor = 0;
  private handle: ServerHandle | null = null;

  constructor(options: MockServerOptions = {}) {
    this.script = options.script ?? [];
    this.fallback = options.fallback ?? OK;
    this.handler = options.handler;
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.handle?.port ?? 0}`;
  }

  start(): this {
    this.handle = Bun.serve({ port: 0, fetch: (request) => this.respond(request) });
    return this;
  }

  stop(): void {
    this.handle?.stop(true);
    this.handle = null;
  }

  private nextBehaviour(hit: Hit, index: number): Behaviour {
    const dynamic = this.handler?.(hit, index);
    if (dynamic !== undefined) {
      return dynamic;
    }
    const scripted = this.script[this.cursor];
    this.cursor += 1;
    return scripted ?? this.fallback;
  }

  private async respond(request: Request): Promise<Response> {
    const url = new URL(request.url);
    let body: string | null = null;
    try {
      const text = await request.text();
      body = text.length > 0 ? text : null;
    } catch {
      body = null;
    }
    const hit: Hit = {
      method: request.method,
      path: url.pathname,
      search: url.search,
      headers: request.headers,
      body,
    };
    this.hits.push(hit);
    const behaviour = this.nextBehaviour(hit, this.hits.length);
    if (behaviour.kind === "hang") {
      await Bun.sleep(behaviour.ms);
      return new Response("late", { status: 200 });
    }
    if (behaviour.kind === "empty") {
      return new Response(null, { status: behaviour.status, headers: behaviour.headers });
    }
    if (behaviour.kind === "text") {
      return new Response(behaviour.text, { status: behaviour.status, headers: behaviour.headers });
    }
    return new Response(JSON.stringify(behaviour.body), {
      status: behaviour.status,
      headers: { "Content-Type": "application/json", ...behaviour.headers },
    });
  }
}
