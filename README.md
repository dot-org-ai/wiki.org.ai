# wiki.org.ai

A high-performance Wikidata API built on ParqueDB.

## Overview

This monorepo contains the packages needed to run a fast, scalable Wikidata API using ParqueDB as the underlying data engine.

## Packages

| Package | Description |
|---------|-------------|
| [@wiki.org.ai/types](./packages/types) | Shared TypeScript types for Wikidata entities |
| [@wiki.org.ai/ingest](./packages/ingest) | Data ingestion scripts for Wikidata dumps |
| [@wiki.org.ai/client](./packages/client) | ParqueDB client SDK for Wikidata |
| [@wiki.org.ai/worker](./packages/worker) | Cloudflare Worker API handlers |

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0

### Installation

```bash
pnpm install
```

### Build

```bash
# Build all packages
pnpm build

# Build specific package
pnpm build:types
pnpm build:ingest
pnpm build:client
pnpm build:worker
```

### Development

```bash
# Start the worker in development mode
pnpm dev
```

### Deploy

```bash
# Deploy the worker to Cloudflare
pnpm deploy
```

## Architecture

```
                    ┌─────────────────┐
                    │  Wikidata Dump  │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │     ingest      │
                    │  (JSON → Parquet)│
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │    ParqueDB     │
                    │   (R2 Storage)  │
                    └────────┬────────┘
                             │
           ┌─────────────────┼─────────────────┐
           │                 │                 │
    ┌──────▼──────┐   ┌──────▼──────┐   ┌──────▼──────┐
    │   worker    │   │   client    │   │    types    │
    │ (CF Worker) │   │    (SDK)    │   │ (TS Types)  │
    └─────────────┘   └─────────────┘   └─────────────┘
```

## Data Model

Wikidata entities are stored in Parquet format, partitioned by:
- Entity type (Items vs Properties)
- Entity ID range (for efficient lookups)
- Claim property (for property-based queries)

## License

MIT
