---
layout: docs
title: Browser, edge and HTTP
description: Call MongoRPC from browsers and edge runtimes over the Connect protocol, or from any HTTP client with plain JSON.
---

The server answers three protocols on one port and picks one per request from its content type:

| Protocol | Clients |
|---|---|
| **gRPC** (HTTP/2) | Go, Dart, Swift, Kotlin SDKs; `grpcurl`; any gRPC client |
| **gRPC-Web** | Existing gRPC-Web clients |
| **Connect** (HTTP/1.1 or HTTP/2, protobuf or JSON) | The JavaScript SDK; `curl`; any HTTP client |

So browsers and edge runtimes call the server directly, with no Envoy or other proxy in between.

## From a browser

Start the server with the origins of your web app:

```bash
mongorpc --cors-origins https://app.example.com,http://localhost:5173 --jwt-secret "$JWT_SECRET" --rules rules.yaml
```

```typescript
import { MongoRPCClient } from '@mongorpc/client';

const client = new MongoRPCClient({ baseUrl: 'https://api.example.com', token: session.accessToken });
```

Use a user's JWT and [rules](../auth-and-rules/) for browser code. Never ship an admin key or a service API key to a browser.

## From edge functions

The JavaScript SDK runs on `fetch`, so it works in Cloudflare Workers, Vercel Edge Functions, Deno Deploy, Netlify and Bun:

```typescript
// Cloudflare Worker
import { MongoRPCClient } from '@mongorpc/client';

export default {
  async fetch(request: Request, env: { MONGORPC_URL: string; MONGORPC_API_KEY: string }) {
    const client = new MongoRPCClient({ baseUrl: env.MONGORPC_URL, apiKey: env.MONGORPC_API_KEY });
    const products = await client.db('shop').collection('products').find({ filter: { inStock: true }, limit: 50 });
    return Response.json(products);
  },
};
```

## Plain HTTP and JSON

Every unary call is a `POST` to `/mongorpc.v1.MongoRPC/<Method>` with a JSON body. Values are typed, as in the [protobuf definitions](https://github.com/mongorpc/proto): `{"stringValue": "a"}`, `{"booleanValue": true}`, `{"int64Value": "42"}`, `{"doubleValue": 1.5}`, `{"timestampValue": "2026-01-01T00:00:00Z"}`, `{"objectIdValue": {"hex": "..."}}`, `{"mapValue": {"fields": {...}}}` and `{"arrayValue": {"values": [...]}}`.

```bash
API=http://localhost:50051/mongorpc.v1.MongoRPC
H=(-H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN")

# Insert
curl -s "${H[@]}" $API/CreateDocument -d '{
  "database": "app", "collection": "todos",
  "document": {"fields": {"title": {"stringValue": "Ship it"}, "owner": {"stringValue": "alice"}, "done": {"booleanValue": false}}}
}'

# Query: filter, sort, limit
curl -s "${H[@]}" $API/ListDocuments -d '{
  "database": "app", "collection": "todos",
  "filter": {"raw": {"fields": {"owner": {"stringValue": "alice"}}}},
  "sort": [{"field": "title", "direction": "DESCENDING"}],
  "pageSize": 20
}'

# Update by id, retry-safe
curl -s "${H[@]}" $API/UpdateDocument -d '{
  "database": "app", "collection": "todos", "id": {"hex": "6b26cf69923e1a4c590cdd43"},
  "update": {"operators": {"set": {"done": {"booleanValue": true}}}},
  "idempotencyKey": "2b1c6c1e-1d8a-4b4e-9d0a-3f0b6f1f7a10"
}'

# Delete by id
curl -s "${H[@]}" $API/DeleteDocument -d '{"database": "app", "collection": "todos", "id": {"hex": "6b26cf69923e1a4c590cdd43"}}'
```

Other unary methods include `GetDocument`, `CountDocuments`, `Distinct`, `InsertMany`, `UpdateMany`, `DeleteMany` and the `FindOneAnd*` family. Streaming methods (`RunQuery`, `Aggregate`, `Watch`) use the Connect streaming format, which the SDKs handle for you.

Errors come back as HTTP status codes with a JSON body such as `{"code": "permission_denied", "message": "access denied"}`.
