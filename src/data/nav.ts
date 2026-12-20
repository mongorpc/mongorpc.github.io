export interface NavPage { title: string; slug: string }
export interface NavSection { section: string; pages: NavPage[] }

/** Sidebar order. `slug` matches the file under src/content/docs. */
export const docsNav: NavSection[] = [
  {
    section: 'Getting started',
    pages: [
      { title: 'Introduction', slug: 'introduction' },
      { title: 'Quickstart', slug: 'quickstart' },
      { title: 'Run the server', slug: 'server' },
    ],
  },
  { section: 'Security', pages: [{ title: 'Auth and rules', slug: 'auth-and-rules' }] },
  {
    section: 'SDKs',
    pages: [
      { title: 'JavaScript / TypeScript', slug: 'sdks/javascript' },
      { title: 'Go', slug: 'sdks/go' },
      { title: 'Dart and Flutter', slug: 'sdks/dart' },
      { title: 'Swift', slug: 'sdks/swift' },
      { title: 'Kotlin', slug: 'sdks/kotlin' },
    ],
  },
  {
    section: 'Features',
    pages: [
      { title: 'Browser, edge and HTTP', slug: 'browser-and-edge' },
      { title: 'Realtime', slug: 'realtime' },
      { title: 'Offline and retries', slug: 'offline' },
      { title: 'AI agents (MCP)', slug: 'mcp' },
    ],
  },
  { section: 'Guides', pages: [{ title: 'Migrate from Atlas', slug: 'migrate-from-atlas' }] },
];

export const flatNav = docsNav.flatMap((s) => s.pages.map((p) => ({ ...p, section: s.section })));
export const docUrl = (slug: string) => `/docs/${slug}/`;

export const site = {
  name: 'MongoRPC',
  version: '2.0',
  github: 'https://github.com/mongorpc',
  repo: 'https://github.com/mongorpc/mongorpc',
  siteRepo: 'https://github.com/mongorpc/mongorpc.github.io',
  image: 'ghcr.io/mongorpc/mongorpc:2',
};
