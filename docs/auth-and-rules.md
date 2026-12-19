---
layout: docs
title: Auth and rules
description: Sign users in with JWTs from your identity provider, give services API keys, and protect collections with CEL security rules.
---

Every call carries credentials, and every collection has rules. Together they decide who can do what, so your apps can call MongoRPC directly without a backend in between.

## Who is calling

| Credential | Send it as | Who the caller is | Use it for |
|---|---|---|---|
| User JWT | `Authorization: Bearer <jwt>` (SDK option `token`) | `auth.userId` = `sub`, `auth.email`, `auth.claims` | Apps acting for a signed-in user |
| API key | `x-api-key: <key>` (SDK option `apiKey`) | A service, with no user identity | Server-to-server calls under rules |
| Admin key and secret | `x-admin-key` + `x-admin-secret` (admin clients) | Admin; **rules are bypassed** | Migrations, back-office scripts |

A JWT with the claim `"admin": true` is also an admin. Identity only ever comes from these verified credentials; headers such as `x-user-id` are ignored.

### JWTs from your identity provider

The server verifies HMAC-signed JWTs (HS256, HS384, HS512) with `--jwt-secret`. The token must have `exp`; `--jwt-issuer` and `--jwt-audience` add `iss` and `aud` checks.

Most providers can sign with a shared secret:

- **Supabase Auth**: access tokens are signed with the project's JWT secret (Project Settings, API). Pass it as `--jwt-secret`.
- **Auth0, Clerk, Firebase Auth, Cognito** and similar: create a JWT template or custom token signed with HS256 and a secret you also give to MongoRPC, or mint a short-lived MongoRPC token in your backend after verifying the provider's token.
- **Your own backend**: sign `{ sub, email, exp }` with the shared secret. The examples' [token.mjs](https://github.com/mongorpc/examples/blob/master/infra/token.mjs) shows how in 20 lines.

Verification of asymmetric keys (RS256 and JWKS) is planned.

```typescript
const client = new MongoRPCClient({ baseUrl: 'https://api.example.com', token: await auth.getToken() });
```

## Security rules

Rules are [CEL](https://cel.dev) expressions in a YAML file passed with `--rules`. Each rule names a `database/collection` path and an operation, and allows the call when it returns `true`. Anything without a matching rule is denied.

```yaml
rules:
  # Each user reads, changes and deletes only their own todos.
  - path: "app/todos"
    operation: read
    allow: "existing.owner == auth.userId"
  - path: "app/todos"
    operation: create
    allow: "auth.userId != '' && incoming.owner == auth.userId"
  - path: "app/todos"
    operation: update
    allow: "existing.owner == auth.userId && incoming.all(op, op in ['$set', '$unset', '$inc', '$push', '$pull', '$addToSet'] && !('owner' in incoming[op]))"
  - path: "app/todos"
    operation: delete
    allow: "existing.owner == auth.userId"

  # A public catalogue that only admins write (no create/update/delete rule).
  - path: "app/products"
    operation: read
    allow: "true"

  # A role from a custom JWT claim.
  - path: "app/reports"
    operation: read
    allow: "auth.claims.role == 'analyst'"
```

The update rule lists the operators it accepts and checks that none of them touches `owner`, so `$set`, `$unset` or `$rename` can't hand a todo to someone else. Anything not on the list, including a whole-document replacement, is denied.

`path` is an exact `database/collection`, or `*/*` as a fallback for every collection without its own rule for that operation. Operations are `read`, `create`, `update`, `delete` and `admin` (collection, index and database management, and aggregation stages that cannot be scoped to one collection).

### What a rule can see

| Variable | Contents |
|---|---|
| `auth.userId`, `auth.email`, `auth.isAdmin`, `auth.claims` | From the verified JWT. Empty for anonymous callers and API keys. |
| `request.database`, `request.collection`, `request.documentId`, `request.operation` | The call. |
| `incoming` | The document being created, or the update operators (`incoming['$set']`, `incoming['$inc']`, ...). |
| `existing` | The stored document being read, updated or deleted. |

### Rules that use `existing` are checked per document

- **Reads**: lists and queries return only the documents the caller may read, `GetDocument` returns `PermissionDenied`, and change streams drop changes the caller may not see. Deletes are checked against the deleted document (server 2.0.1 and later, MongoDB 6.0+; see [Realtime](realtime.md#deletes-under-owner-rules)). A `limit` applies before filtering, so a page can hold fewer documents than asked.
- **Updates and deletes** (server 2.0.1 and later): every document the write would change is checked first. For `UpdateMany` and `DeleteMany`, one denied document fails the whole call and nothing is written, so filter on the owner too. Each document is written only while it is unchanged since its check.
- Counts, `distinct` and aggregations have no single document to check, so against a rule that uses `existing` they return `PermissionDenied`. Run them from your backend as an admin, or keep aggregate data in a collection with its own rules.

> On server 2.0.0, update and delete rules cannot use `existing` (the call is refused). Upgrade to 2.0.1 for owner-only writes.

Rules filter results; they do not rewrite your query. Filter on the fields your rules check, and index them:

```typescript
await todos.find({ filter: { owner: userId } }); // fast, and returns only what the rule allows anyway
```

The full reference is [docs/rules.md](https://github.com/mongorpc/mongorpc/blob/main/docs/rules.md) in the server repository.

## Checklist for production

- Set `--jwt-secret` (or `--api-keys`) so anonymous calls are refused.
- Load a rules file, and give every collection your apps touch explicit rules.
- Keep admin credentials and `admin: true` tokens out of apps and agents.
- Serve over TLS, and set `--cors-origins` to your web app's origins only.
