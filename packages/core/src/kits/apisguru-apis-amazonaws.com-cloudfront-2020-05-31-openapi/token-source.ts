/** Single-flight bearer token acquisition shared by concurrent requests. */
export class SharedTokenSource {
  private pending: Promise<string> | null = null;
  private fresh: string | null = null;

  constructor(
    private readonly provider: { getToken(): string | undefined; refresh(): Promise<string> }
  ) {}

  /** Returns the `Bearer ...` header value, refreshing at most once at a time. */
  async header(): Promise<string | undefined> {
    const cached = this.provider.getToken();
    if (cached !== undefined && cached.length > 0) return `Bearer ${cached}`;
    if (this.fresh !== null) return `Bearer ${this.fresh}`;
    let pending = this.pending;
    if (pending === null) {
      pending = Promise.resolve()
        .then(() => this.provider.refresh())
        .then((token) => {
          if (token.length === 0) {
            throw new Error("token refresh returned an empty token");
          }
          this.fresh = token;
          return token;
        })
        .finally(() => {
          this.pending = null;
        });
      this.pending = pending;
    }
    return `Bearer ${await pending}`;
  }
}
