---
layout: docs
title: Dart and Flutter
description: Use mongorpc_dart from Flutter apps and Dart servers.
---

```bash
flutter pub add mongorpc_dart   # or: dart pub add mongorpc_dart
```

[`mongorpc_dart`](https://pub.dev/packages/mongorpc_dart) speaks gRPC over HTTP/2 and works in Flutter on iOS, Android, macOS, Windows and Linux, and in Dart servers and CLIs. For Flutter web, use the [Connect JSON API](../../browser-and-edge/) or the JavaScript SDK.

## Connect

```dart
import 'package:mongorpc_dart/mongorpc_dart.dart';

final client = MongoRPC('api.example.com:443', secure: true, token: jwt);
final todos = client.database('app').collection('todos');
```

For local development: `MongoRPC('localhost:50051', token: jwt)`.

## Read and write

```dart
final id = await todos.insertOne({'title': 'Ship it', 'owner': uid, 'createdAt': DateTime.now()});
final todo = await todos.findById(id);
final open = await todos.find({'owner': uid, 'done': false}, sort: {'createdAt': -1}, limit: 20);
await todos.updateById(id, {'\$set': {'done': true}}, idempotencyKey: key); // retry-safe
await todos.deleteById(id);
```

`sort` and `skip` need `mongorpc_dart` 2.0.1 or later.

## Live data

```dart
await for (final change in todos.watch(onResumeToken: (t) => save(t))) {
  if (change['operationType'] == 'resync') {
    await reload();
    continue;
  }
  apply(change);
}
```

`onSnapshot(id)` and `onQuerySnapshot(filter)` give you a document or query result that stays current; in Flutter, feed them to a `StreamBuilder`. See [Realtime](../../realtime/).

Example: [console_crud](https://github.com/mongorpc/examples/tree/master/dart/console_crud).
