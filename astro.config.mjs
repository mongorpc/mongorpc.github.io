import { defineConfig } from 'astro/config';

/** Numbers each code line and tags the block with its language. */
const codeTransformer = {
  pre(node) {
    node.properties['data-lang'] = this.options.lang;
  },
  line(node) {
    this.addClassToHast(node, 'line');
  },
};

export default defineConfig({
  site: 'https://mongorpc.github.io',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      transformers: [codeTransformer],
    },
  },
});
