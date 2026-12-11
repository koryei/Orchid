/**
 * Stateful in-process HTTP mock used by the chaos suites. Each request gets
 * the next scripted behaviour, so a test can reproduce 429 backoff, transient
 * 5xx outages, hangs, malformed payloads and empty 204 responses.
 */

/** One scripted HTTP response. */
export interface Step {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

/** Behaviour of the mock for a given request number (1-based). */
export type Behaviour = (request: Request, hit: number) => Response | Promise<Response>;

/** Last step repeats forever once the script is exhausted. */
export function script(steps: readonly Step[]): Behaviour {
  return async (_request, hit) => {
    const index = Math.min(Math.max(hit - 1, 0), steps.length - 1);
    const step = steps[index] ?? { status: 200 };
    if (step.delayMs !== undefined && step.delayMs > 0) {
      await Bun.sleep(step.delayMs);
    }
    return new Response(step.body ?? null, { status: step.status, headers: step.headers });
  };
}

/** JSON response step. */
export function jsonStep(status: number, body: unknown, headers: Record<string, string> = {}): Step {
  return {
    status,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  };
}

/** Local Bun.serve instance counting every request it receives. */
export class MockHub {
  hits = 0;
  readonly baseUrl: string;
  private server: ReturnType<typeof Bun.serve> | null;

  constructor(behaviour: Behaviour) {
    this.server = Bun.serve({
      port: 0,
      fetch: async (request) => {
        this.hits += 1;
        return behaviour(request, this.hits);
      },
    });
    this.baseUrl = `http://127.0.0.1:${this.server.port}`;
  }

  stop(): void {
    if (this.server !== null) {
      this.server.stop(true);
      this.server = null;
    }
  }
}

/** Run a test body against a fresh mock and always shut the server down. */
export async function withHub<T>(behaviour: Behaviour, run: (hub: MockHub) => Promise<T>): Promise<T> {
  const hub = new MockHub(behaviour);
  try {
    return await run(hub);
  } finally {
    hub.stop();
  }
}
