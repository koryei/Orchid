---
name: apisguru-apis-portfoliooptimizer-io-1-0-9-openapi
description: Call the Portfolio Optimizer API (version 1.0.9, 94 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-portfoliooptimizer.io-1.0.9-openapi. Use when a task mentions Portfolio Optimizer or operations such as POST /assets/analysis/absorption-ratio, POST /assets/analysis/turbulence-index, POST /assets/correlation/matrix.
---

# Portfolio Optimizer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Portfolio Optimizer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-portfoliooptimizer.io-1.0.9-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-portfoliooptimizer.io-1.0.9-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.portfoliooptimizer.io/v1`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (25 of 94 shown)

- `POST /assets/analysis/absorption-ratio`: Absorption Ratio
- `POST /assets/analysis/turbulence-index`: Turbulence Index
- `POST /assets/correlation/matrix`: Correlation Matrix
- `POST /assets/correlation/matrix/bounds`: Correlation Matrix Bounds
- `POST /assets/correlation/matrix/denoised`: Denoised Correlation Matrix
- `POST /assets/correlation/matrix/distance`: Correlation Matrix Distance
- `POST /assets/correlation/matrix/effective-rank`: Correlation Matrix Effective Rank
- `POST /assets/correlation/matrix/informativeness`: Correlation Matrix Informativeness
- `POST /assets/correlation/matrix/nearest`: Nearest Correlation Matrix
- `POST /assets/correlation/matrix/random`: Random Correlation Matrix
- `POST /assets/correlation/matrix/shrinkage`: Correlation Matrix Shrinkage
- `POST /assets/correlation/matrix/theory-implied`: Theory-Implied Correlation Matrix
- `POST /assets/correlation/matrix/validation`: Correlation Matrix Validation
- `POST /assets/covariance/matrix`: Covariance Matrix
- `POST /assets/covariance/matrix/effective-rank`: Covariance Matrix Effective Rank
- `POST /assets/covariance/matrix/exponentially-weighted`: Exponentially Weighted Covariance Matrix
- `POST /assets/covariance/matrix/validation`: Covariance Matrix Validation
- `POST /assets/kurtosis`: Kurtosis
- `POST /assets/prices/adjusted`: Adjusted Prices
- `POST /assets/prices/adjusted/forward`: Forward-Adjusted Prices
- `POST /assets/returns`: Arithmetic Returns
- `POST /assets/returns/average`: Arithmetic Average Return
- `POST /assets/returns/logarithmic`: Logarithmic Returns
- `POST /assets/returns/simulation/bootstrap`: Bootstrap
- `POST /assets/returns/simulation/monte-carlo/cornish-fisher`: Cornish-Fisher Distribution

## Verify

Run `bun test` inside `packages/apisguru-apis-portfoliooptimizer.io-1.0.9-openapi/`.
