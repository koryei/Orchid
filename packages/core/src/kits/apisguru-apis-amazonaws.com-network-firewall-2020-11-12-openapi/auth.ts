/**
 * Single-flight token authentication for the Network Firewall SDK.
 *
 * AWS style callers rotate short-lived credentials (STS / OAuth sessions)
 * constantly, and a naive client refreshes once per concurrent request: many
 * refreshes race, the slowest one wins, and a half-written credential can be
 * observed. {@link RefreshingAuth} funnels every concurrent caller through one
 * in-flight refresh (see `createRefreshGate`) and retries exactly once after a
 * 401 so a rotated token is picked up without a caller-visible failure.
 */
import { NetworkFirewallApiError, type RequestOptions } from "./transport";
import { assertSafeHeader, createRefreshGate } from "./security";

/** Configuration for {@link RefreshingAuth}. */
export interface RefreshingAuthConfig {
  /** Loads a fresh token; called at most once per concurrent refresh. */
  load: () => Promise<string>;
  /** Header that carries the token. Defaults to `Authorization`. */
  header?: string;
  /** Prefix placed before the token. Defaults to `Bearer `. */
  scheme?: string;
}

/** Header map ready to be handed to an SDK method. */
export type AuthHeaders = Record<string, string>;

/**
 * Token holder with single-flight refresh and one-shot 401 recovery.
 */
export class RefreshingAuth {
  private readonly gate: () => Promise<string>;
  private readonly header: string;
  private readonly scheme: string;

  constructor(config: RefreshingAuthConfig) {
    this.gate = createRefreshGate(config.load);
    this.header = config.header ?? "Authorization";
    this.scheme = config.scheme ?? "Bearer ";
    assertSafeHeader(this.header, "x");
  }

  /** Returns the current token, sharing one refresh with concurrent callers. */
  token(): Promise<string> {
    return this.gate();
  }

  /** Builds the header map for a request. */
  async headers(): Promise<AuthHeaders> {
    const value = `${this.scheme}${await this.token()}`;
    assertSafeHeader(this.header, value);
    return { [this.header]: value };
  }

  /**
   * Runs `call` with fresh headers and retries it once with a rotated token
   * when the service answers 401.
   */
  async run<T>(call: (headers: AuthHeaders, options: RequestOptions) => Promise<T>): Promise<T> {
    try {
      return await call(await this.headers(), {});
    } catch (error) {
      if (!(error instanceof NetworkFirewallApiError) || error.status !== 401) {
        throw error;
      }
      return call(await this.headers(), {});
    }
  }
}

/** Creates a {@link RefreshingAuth} from a loader. */
export function createAuth(config: RefreshingAuthConfig): RefreshingAuth {
  return new RefreshingAuth(config);
}
