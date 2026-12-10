/**
 * Machine-readable catalogue of every operation exposed by the Portfolio
 * Optimizer OpenAPI specification (version 1.0.9).
 *
 * Each entry keeps the HTTP method, the absolute path, a stable
 * `operationId` and the human readable summary from the specification, so
 * that the SDK and the MCP server can never drift away from the contract.
 */

export interface EndpointDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

/** Every (path, summary) pair declared in `paths` of the specification. */
const OPERATIONS = [
  ["/assets/analysis/absorption-ratio", "Absorption Ratio"],
  ["/assets/analysis/turbulence-index", "Turbulence Index"],
  ["/assets/correlation/matrix", "Correlation Matrix"],
  ["/assets/correlation/matrix/bounds", "Correlation Matrix Bounds"],
  ["/assets/correlation/matrix/denoised", "Denoised Correlation Matrix"],
  ["/assets/correlation/matrix/distance", "Correlation Matrix Distance"],
  ["/assets/correlation/matrix/effective-rank", "Correlation Matrix Effective Rank"],
  ["/assets/correlation/matrix/informativeness", "Correlation Matrix Informativeness"],
  ["/assets/correlation/matrix/nearest", "Nearest Correlation Matrix"],
  ["/assets/correlation/matrix/random", "Random Correlation Matrix"],
  ["/assets/correlation/matrix/shrinkage", "Correlation Matrix Shrinkage"],
  ["/assets/correlation/matrix/theory-implied", "Theory-Implied Correlation Matrix"],
  ["/assets/correlation/matrix/validation", "Correlation Matrix Validation"],
  ["/assets/covariance/matrix", "Covariance Matrix"],
  ["/assets/covariance/matrix/effective-rank", "Covariance Matrix Effective Rank"],
  ["/assets/covariance/matrix/exponentially-weighted", "Exponentially Weighted Covariance Matrix"],
  ["/assets/covariance/matrix/validation", "Covariance Matrix Validation"],
  ["/assets/kurtosis", "Kurtosis"],
  ["/assets/prices/adjusted", "Adjusted Prices"],
  ["/assets/prices/adjusted/forward", "Forward-Adjusted Prices"],
  ["/assets/returns", "Arithmetic Returns"],
  ["/assets/returns/average", "Arithmetic Average Return"],
  ["/assets/returns/logarithmic", "Logarithmic Returns"],
  ["/assets/returns/simulation/bootstrap", "Bootstrap"],
  ["/assets/returns/simulation/monte-carlo/cornish-fisher", "Cornish-Fisher Distribution"],
  ["/assets/returns/simulation/monte-carlo/cornish-fisher/corrected", "Corrected Cornish-Fisher Distribution"],
  ["/assets/returns/simulation/monte-carlo/gaussian", "Gaussian Distribution"],
  ["/assets/returns/turbulence-partitioned", "Turbulence-partitioned Asset Returns"],
  ["/assets/skewness", "Skewness"],
  ["/assets/variance", "Variance"],
  ["/assets/volatility", "Volatility"],
  ["/factors/residualization", "Residualization"],
  ["/portfolio/analysis/alpha", "Alpha"],
  ["/portfolio/analysis/beta", "Beta"],
  ["/portfolio/analysis/contributions/return", "Return Contributions"],
  ["/portfolio/analysis/contributions/risk", "Risk Contributions"],
  ["/portfolio/analysis/correlation-spectrum", "Correlation Spectrum"],
  ["/portfolio/analysis/diversification-ratio", "Diversification Ratio"],
  ["/portfolio/analysis/drawdowns", "Drawdowns"],
  ["/portfolio/analysis/effective-number-of-bets", "Effective Number of Bets"],
  ["/portfolio/analysis/factors/exposures", "Factor Exposures"],
  ["/portfolio/analysis/mean-variance/efficient-frontier", "Mean-Variance Efficient Frontier"],
  ["/portfolio/analysis/mean-variance/minimum-variance-frontier", "Mean-Variance Minimum Variance Frontier"],
  ["/portfolio/analysis/return", "Arithmetic Return"],
  ["/portfolio/analysis/returns/average", "Arithmetic Average Return"],
  ["/portfolio/analysis/sharpe-ratio", "Sharpe Ratio"],
  ["/portfolio/analysis/sharpe-ratio/bias-adjusted", "Bias-Adjusted Sharpe Ratio"],
  ["/portfolio/analysis/sharpe-ratio/confidence-interval", "Sharpe Ratio Confidence Interval"],
  ["/portfolio/analysis/sharpe-ratio/probabilistic", "Probabilistic Sharpe Ratio"],
  ["/portfolio/analysis/sharpe-ratio/probabilistic/minimum-track-record-length", "Minimum Track Record Length"],
  ["/portfolio/analysis/tracking-error", "Tracking Error"],
  ["/portfolio/analysis/ulcer-index", "Ulcer Index"],
  ["/portfolio/analysis/ulcer-performance-index", "Ulcer Performance Index"],
  ["/portfolio/analysis/value-at-risk/conditional/cornish-fisher", "Cornish-Fisher Conditional Value At Risk"],
  ["/portfolio/analysis/value-at-risk/conditional/cornish-fisher/corrected", "Corrected Cornish-Fisher Conditional Value At Risk"],
  ["/portfolio/analysis/value-at-risk/conditional/gaussian", "Gaussian Conditional Value At Risk"],
  ["/portfolio/analysis/value-at-risk/conditional/historical", "Historical Conditional Value At Risk"],
  ["/portfolio/analysis/value-at-risk/cornish-fisher", "Cornish-Fisher Value At Risk"],
  ["/portfolio/analysis/value-at-risk/cornish-fisher/corrected", "Corrected Cornish-Fisher Value At Risk"],
  ["/portfolio/analysis/value-at-risk/gaussian", "Gaussian Value At Risk"],
  ["/portfolio/analysis/value-at-risk/historical", "Historical Value At Risk"],
  ["/portfolio/analysis/volatility", "Volatility"],
  ["/portfolio/construction/investable", "Investable Portfolio"],
  ["/portfolio/construction/mimicking", "Mimicking Portfolio"],
  ["/portfolio/construction/random", "Random Portfolio"],
  ["/portfolio/optimization/equal-risk-contributions", "Equal Risk Contributions Portfolio"],
  ["/portfolio/optimization/equal-sharpe-ratio-contributions", "Equal Sharpe Ratio Contributions Portfolio"],
  ["/portfolio/optimization/equal-volatility-weighted", "Equal Volatility Weighted Portfolio"],
  ["/portfolio/optimization/equal-weighted", "Equal Weighted Portfolio"],
  ["/portfolio/optimization/hierarchical-risk-parity", "Hierarchical Risk Parity Portfolio"],
  ["/portfolio/optimization/hierarchical-risk-parity/clustering-based", "Hierarchical Clustering-Based Risk Parity Portfolio"],
  ["/portfolio/optimization/inverse-variance-weighted", "Inverse Variance Weighted Portfolio"],
  ["/portfolio/optimization/inverse-volatility-weighted", "Inverse Volatility Weighted Portfolio"],
  ["/portfolio/optimization/market-capitalization-weighted", "Market Capitalization Weighted Portfolio"],
  ["/portfolio/optimization/maximum-decorrelation", "Maximum Decorrelation Portfolio"],
  ["/portfolio/optimization/maximum-return", "Maximum Return Portfolio"],
  ["/portfolio/optimization/maximum-return/diversified", "Diversified Maximum Return Portfolio"],
  ["/portfolio/optimization/maximum-return/subset-resampling-based", "Subset Resampling-Based Maximum Return Portfolio"],
  ["/portfolio/optimization/maximum-sharpe-ratio", "Maximum Sharpe Ratio Portfolio"],
  ["/portfolio/optimization/maximum-sharpe-ratio/diversified", "Diversified Maximum Sharpe Ratio Portfolio"],
  ["/portfolio/optimization/maximum-sharpe-ratio/subset-resampling-based", "Subset Resampling-Based Maximum Sharpe Ratio Portfolio"],
  ["/portfolio/optimization/maximum-ulcer-performance-index", "Maximum Ulcer Performance Index Portfolio"],
  ["/portfolio/optimization/mean-variance-efficient", "Mean-Variance Efficient Portfolio"],
  ["/portfolio/optimization/mean-variance-efficient/diversified", "Diversified Mean-Variance Efficient Portfolio"],
  ["/portfolio/optimization/mean-variance-efficient/subset-resampling-based", "Subset Resampling-Based Mean-Variance Efficient Portfolio"],
  ["/portfolio/optimization/minimum-correlation", "Minimum Correlation Portfolio"],
  ["/portfolio/optimization/minimum-ulcer-index", "Minimum Ulcer Index Portfolio"],
  ["/portfolio/optimization/minimum-variance", "Minimum Variance Portfolio"],
  ["/portfolio/optimization/minimum-variance/diversified", "Diversified Minimum Variance Portfolio"],
  ["/portfolio/optimization/minimum-variance/subset-resampling-based", "Subset Resampling-Based Minimum Variance Portfolio"],
  ["/portfolio/optimization/most-diversified", "Most Diversified Portfolio"],
  ["/portfolio/simulation/rebalancing/drift-weight", "Drift-weight Portfolio Rebalancing"],
  ["/portfolio/simulation/rebalancing/fixed-weight", "Fixed-weight Portfolio Rebalancing"],
  ["/portfolio/simulation/rebalancing/random-weight", "Random-weight Portfolio Rebalancing"],
] as const;

/** All operations of this specification are exposed through HTTP POST. */
const HTTP_METHOD = "POST";

/** Union of every path declared by the specification. */
export type EndpointPath = (typeof OPERATIONS)[number][0];

function toOperationId(path: string): string {
  const segments = path.split("/").filter((segment) => segment.length > 0);
  const camelCase = segments
    .map((segment) =>
      segment
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(""),
    )
    .join("");
  return `post${camelCase}`;
}

export const ENDPOINTS: readonly EndpointDefinition[] = OPERATIONS.map(([path, summary]) => ({
  method: HTTP_METHOD,
  path,
  operationId: toOperationId(path),
  summary,
}));

export const ENDPOINT_BY_OPERATION_ID: ReadonlyMap<string, EndpointDefinition> = new Map(
  ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]),
);

export const ENDPOINT_BY_PATH: ReadonlyMap<string, EndpointDefinition> = new Map(
  ENDPOINTS.map((endpoint) => [endpoint.path, endpoint]),
);
