---
title: Documentation
description: MongoRPC docs. Run the server, sign users in, write security rules, and use the SDKs, realtime, offline sync and MCP.
---

MongoRPC is an open-source API layer for MongoDB. You run one stateless server next to the MongoDB you already have, and your apps talk to it through typed SDKs instead of a driver and a hand-written backend:

- **SDKs** for JavaScript/TypeScript (browser, Node, Deno, Bun, edge), Go, Dart and Flutter, Swift, and Kotlin.
- **Security rules** in [CEL](https://cel.dev), checked on every call with the user from a verified JWT, so clients can talk to the database directly.
- **Realtime**: resumable change streams that catch up after a disconnect, and live queries in every SDK.
- **Offline sync** in the JavaScript SDK: a local cache, writes queued while offline, and retries that never apply twice.
- **One port, three protocols**: gRPC, gRPC-Web and [Connect](https://connectrpc.com) (binary or plain JSON over HTTP).
- **MCP endpoint** so Claude and other AI agents can query your data under the same rules.

It replaces the parts of MongoDB Atlas App Services that were retired in September 2025 (the Data API, HTTPS endpoints and Device Sync), and it works with any MongoDB 6.0+: Atlas, self-hosted, or another cloud. See [Migrate from Atlas](/docs/migrate-from-atlas/).

## Start here

1. [Quickstart](/docs/quickstart/): MongoDB and MongoRPC in Docker, a token, and your first query, in about five minutes.
2. [Auth and rules](/docs/auth-and-rules/): connect your identity provider and lock down your collections.
3. Pick your SDK: [JavaScript](/docs/sdks/javascript/), [Go](/docs/sdks/go/), [Dart and Flutter](/docs/sdks/dart/), [Swift](/docs/sdks/swift/), [Kotlin](/docs/sdks/kotlin/).

## Versions

The current release is **v2.0**: server image `ghcr.io/mongorpc/mongorpc:2`, `@mongorpc/client` 2.0, `github.com/mongorpc/mongorpc-go/v2`, `mongorpc_dart` 2.0, `mongorpc-swift` 2.0. The Kotlin SDK is built from source until its Maven Central release. Release notes are in each repository's CHANGELOG, starting with the [server's](https://github.com/mongorpc/mongorpc/blob/main/CHANGELOG.md).

Runnable code for every SDK is in [mongorpc/examples](https://github.com/mongorpc/examples).
