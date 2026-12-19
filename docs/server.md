---
layout: docs
title: Run the server
description: Run MongoRPC with Docker or from source, configure it, and put it behind TLS, a load balancer or Kubernetes.
---

MongoRPC is one stateless Go binary. Run as many copies as you like behind a load balancer; all state lives in MongoDB.

## Requirements

- MongoDB 6.0 or later, on Atlas, self-hosted or any cloud. Use a **replica set** (one node is fine) for change streams (`watch`, live queries) and idempotent writes. Atlas clusters are always replica sets.
- The user in your connection string needs read and write access to your databases, plus `mongorpc_internal` if you use idempotency keys.

## Docker

Images for `linux/amd64` and `linux/arm64` are published to GitHub Container Registry with SBOM and build provenance:

```bash
docker run -d --name mongorpc -p 50051:50051 -p 9090:9090 \
  -e MONGODB_URI='mongodb+srv://user:pass@cluster0.example.mongodb.net/' \
  -e MONGODB_DATABASE=app \
  -e MONGORPC_JWT_SECRET="$JWT_SECRET" \
  -e MONGORPC_RULES=/etc/mongorpc/rules.yaml \
  -v "$PWD/rules.yaml:/etc/mongorpc/rules.yaml:ro" \
  ghcr.io/mongorpc/mongorpc:2
```

Tags: `2` (latest 2.x), `2.0`, `2.0.0` and `latest`. Pin a minor or patch tag in production.

A complete Docker Compose setup with a replica set is in [mongorpc/examples](https://github.com/mongorpc/examples/blob/master/infra/docker-compose.yml).

## From source

```bash
git clone https://github.com/mongorpc/mongorpc.git && cd mongorpc
go build -o mongorpc ./cmd/server   # Go 1.26+
./mongorpc --mongodb-uri mongodb://localhost:27017 --jwt-secret "$JWT_SECRET"
```

The binary listens on `localhost:50051` by default; set `--address 0.0.0.0:50051` to accept other hosts (the Docker image already does).

## Configuration

Every flag has an environment variable.

| Flag | Environment | Default | |
|---|---|---|---|
| `--address` | `SERVER_ADDRESS` | `localhost:50051` | gRPC, gRPC-Web, Connect and `/mcp` |
| `--mongodb-uri` | `MONGODB_URI` | `mongodb://localhost:27017` | |
| `--database` | `MONGODB_DATABASE` | `mongorpc` | Default database (used by MCP) |
| `--jwt-secret` | `MONGORPC_JWT_SECRET` | | HMAC secret for user JWTs (HS256/384/512) |
| `--jwt-issuer`, `--jwt-audience` | `MONGORPC_JWT_ISSUER`, `MONGORPC_JWT_AUDIENCE` | | Required `iss` and `aud`, if set |
| `--api-keys` | `API_KEYS` | | Keys for services (no user identity) |
| `--admin-key`, `--admin-secret` | `MONGORPC_ADMIN_KEY`, `MONGORPC_ADMIN_SECRET` | | Admin credentials; bypass rules |
| `--rules` | `MONGORPC_RULES` | | Security rules YAML |
| `--cors-origins` | `CORS_ORIGINS` | | Browser origins allowed to call the API, or `*` |
| `--watch-heartbeat` | `MONGORPC_WATCH_HEARTBEAT` | `10s` | Idle change streams send a resume token this often |
| `--watch-pre-images` | `MONGORPC_WATCH_PRE_IMAGES` | `true` | Turn on change stream pre-images for collections watched under read rules, so deletes reach live queries (MongoDB 6.0+, needs `collMod`) |
| `--idempotency-ttl` | `MONGORPC_IDEMPOTENCY_TTL` | `24h` | How long idempotency keys are remembered |
| `--mcp` | `MONGORPC_MCP` | `false` | Serve the MCP endpoint at `/mcp` |
| `--mcp-allow-writes` | `MONGORPC_MCP_ALLOW_WRITES` | `false` | Expose MCP insert, update and delete tools |
| `--mcp-max-results` | `MONGORPC_MCP_MAX_RESULTS` | `100` | Cap on MCP `find` and `aggregate` results |
| `--rate-limit`, `--rate-burst` | `RATE_LIMIT`, `RATE_BURST` | `100`, `200` | Requests per second and burst |
| `--circuit-breaker-threshold` | `CIRCUIT_BREAKER_THRESHOLD` | `5` | Failures before the circuit opens (0 disables) |
| `--metrics-address` | `METRICS_ADDRESS` | `:9090` | Prometheus metrics |
| `--enable-tracing` | `ENABLE_TRACING` | `false` | OpenTelemetry tracing |
| `--debug` | `DEBUG` | `false` | Debug logging |

> Without `--jwt-secret` or `--api-keys`, the server accepts anonymous calls and logs a warning. Without `--rules`, every authenticated call to a collection is allowed. Set both in production.

## TLS, proxies and load balancers

The server speaks cleartext HTTP/1.1 and HTTP/2 (h2c). Terminate TLS in front of it, at your load balancer, ingress or a proxy such as Caddy, Envoy or nginx. Make sure the proxy forwards HTTP/2 to the server if you use native gRPC clients (Go, Dart, Swift, Kotlin; the Go and Swift SDKs can't use TLS yet, so they need a private network path); browser and JavaScript clients use the Connect protocol, which also works over HTTP/1.1.

Change streams are long-lived requests. Raise idle timeouts on proxies above `--watch-heartbeat` (10 seconds by default) so they do not cut idle streams. Sticky sessions are not needed.

## Health, metrics and probes

- The standard `grpc.health.v1.Health` service answers without authentication, for load balancers and Kubernetes gRPC probes.
- Prometheus metrics are on `--metrics-address` (`:9090/metrics`).
- gRPC reflection is on, so `grpcurl -plaintext localhost:50051 list` works.

## Upgrading

Read the [CHANGELOG](https://github.com/mongorpc/mongorpc/blob/main/CHANGELOG.md) before a major upgrade. The wire API is still `mongorpc.v1`. Since 1.0 the server added identity from verified JWTs only (1.1: `x-user-id` headers are ignored), Connect and gRPC-Web (1.1), MCP (1.2), and resumable change streams, idempotency keys and per-document rules (2.0).
