# mongorpc.github.io

Website and documentation for [MongoRPC](https://github.com/mongorpc/mongorpc), served by GitHub Pages at https://mongorpc.github.io.

- `index.html`: home page
- `docs/`: documentation pages in Markdown (they get `layout: docs` automatically)
- `_data/docs_nav.yml`: the docs sidebar, grouped into sections; the previous/next links follow its order
- `_layouts/`, `_includes/`: page templates (`base`, `docs`, header, footer, search)
- `assets/css/site.scss`, `assets/js/site.js`: styles (light and dark) and the theme toggle, ⌘K search, "On this page" and copy buttons
- `search.json`: the search index, built by Jekyll from the docs pages

Preview locally with `bundle install && bundle exec jekyll serve`, then open http://localhost:4000.
