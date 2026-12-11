/**
 * Single-flight holder for an OAuth access token.
 *
 * Concurrent callers that observe an expired token share exactly one refresh
 * round-trip, so a burst of 401 responses cannot stampede the identity
 * provider or interleave two different tokens.
 */
export class SingleFlightToken {
  private value: string | undefined;
  private pending: Promise<string> | undefined;
  private refreshes = 0;

  constructor(initial?: string) {
    this.value = initial;
  }

  /** Current token, if one is known. */
  get current(): string | undefined {
    return this.value;
  }

  /** Number of refresh round-trips actually started. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Replace the token (for example after an explicit sign-in). */
  set(token: string): void {
    this.value = token;
  }

  /**
   * Return a usable token.
   *
   * `stale` is the token that just failed: when it is still the current value a
   * refresh is performed, and every concurrent caller awaits the same promise.
   */
  async get(loader: () => Promise<string>, stale?: string): Promise<string> {
    if (this.value !== undefined && (stale === undefined || stale !== this.value)) {
      return this.value;
    }
    if (this.pending === undefined) {
      this.refreshes += 1;
      this.pending = loader().then(
        (token: string) => {
          this.value = token;
          this.pending = undefined;
          return token;
        },
        (error: unknown) => {
          this.pending = undefined;
          throw error;
        }
      );
    }
    return this.pending;
  }
}
