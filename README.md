# mongorpc.github.io

The MongoRPC website and documentation, live at <https://mongorpc.github.io/>.

Built with [Astro](https://astro.build). Docs are Markdown files in `src/content/docs`; the sidebar order is in `src/data/nav.ts`. Search is [Pagefind](https://pagefind.app), built after Astro.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/, including the search index
```

Pushes to `master` build and deploy with GitHub Actions (`.github/workflows/deploy.yml`). In the repository's Pages settings, Source must be **GitHub Actions**.

## Writing docs

- Each page needs `title` and `description` front matter. The description is shown under the title.
- Link to other pages with absolute paths such as `/docs/auth-and-rules/`.
- A blockquote renders as a callout.
- Add new pages to `src/data/nav.ts` so they appear in the sidebar and the previous/next links.
