import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';

export const getStaticPaths: GetStaticPaths = async () => {
  const docs = await getCollection('docs');
  return docs.map((entry) => ({ params: { slug: entry.id }, props: { entry } }));
};

/** Raw markdown for "Copy as markdown" and for agents. */
export const GET: APIRoute = ({ props }) => {
  const { entry } = props as { entry: { data: { title: string; description: string }; body?: string } };
  const text = `# ${entry.data.title}\n\n${entry.data.description}\n\n${entry.body ?? ''}`;
  return new Response(text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
