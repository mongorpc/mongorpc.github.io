export const sdkSamples = [
  { id: 'ts', file: 'app.ts', lang: 'typescript', code: `import { MongoRPCClient, indexedDBStore } from '@mongorpc/client';

const client = new MongoRPCClient({
  baseUrl: 'https://api.example.com',
  token: userJwt,
  offline: { store: indexedDBStore('my-app') },
});

const todos = client.db('app').collection('todos');
await todos.insertOne({ title: 'Works offline', done: false, owner: uid });

for await (const snap of todos.onQuerySnapshot({ owner: uid })) {
  render(snap.documents);
}` },
  { id: 'go', file: 'main.go', lang: 'go', code: `client, err := mongorpc.NewClient("localhost:50051",
    mongorpc.WithToken(userJwt))
if err != nil {
    return err
}

todos := client.Database("app").Collection("todos")
open, err := todos.Find(ctx, mongorpc.Filter{"owner": uid, "done": false},
    mongorpc.FindOptions{Sort: map[string]int{"createdAt": -1}, Limit: 20})

events, err := todos.Watch(ctx, nil, mongorpc.ChangeStreamOptions{
    OnResumeToken: func(t []byte) { save(t) },
})` },
  { id: 'dart', file: 'main.dart', lang: 'dart', code: `final client = MongoRPC('api.example.com:443', secure: true, token: jwt);
final todos = client.database('app').collection('todos');

final id = await todos.insertOne({
  'title': 'Ship it',
  'owner': uid,
  'createdAt': DateTime.now(),
});

await for (final change in todos.watch()) {
  apply(change);
}` },
  { id: 'swift', file: 'App.swift', lang: 'swift', code: `import MongoRPC

let client = MongoRPC(host: "localhost", port: 50051, token: jwt)
let todos = client.database("app").collection("todos")

let id = try await todos.insertOne([
  "title": "Ship it", "owner": uid, "done": false,
])
let open = try await todos.find(["owner": uid, "done": false], limit: 20)` },
  { id: 'curl', file: 'curl', lang: 'bash', code: `# Plain JSON over HTTP with the Connect protocol
curl https://api.example.com/mongorpc.v1.MongoRPC/ListDocuments \\
  -H 'Content-Type: application/json' \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{"database": "app", "collection": "todos", "pageSize": 20}'` },
];

export const rulesSample = `rules:
  - path: "app/todos"
    operation: read
    allow: "existing.owner == auth.userId"
  - path: "app/todos"
    operation: create
    allow: "incoming.owner == auth.userId"
  - path: "app/todos"
    operation: update
    allow: >-
      existing.owner == auth.userId &&
      incoming.all(op, op in ['$set', '$inc', '$push']
        && !('owner' in incoming[op]))`;

export const mcpSample = `{
  "mcpServers": {
    "mongorpc": {
      "type": "http",
      "url": "https://api.example.com/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}`;

export const dockerCmd =
  'docker run -p 127.0.0.1:50051:50051 -e MONGODB_URI=mongodb://host.docker.internal:27017 -e MONGORPC_JWT_SECRET=change-me ghcr.io/mongorpc/mongorpc:2';
