import { error } from "@sveltejs/kit";
import { api } from "$lib/api/client";
import type { PageLoad } from "./$types";

// `+page@.svelte` skips the organizer layouts, including [slug]/+layout.ts,
// so repeat its options: slugs come from the database and can't be prerendered.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ params }) => {
  const { data, response } = await api.GET("/api/hackathons/{slug}", {
    params: { path: { slug: params.slug } },
  });

  if (!data) error(response.status, "Hackathon not found");

  return { hackathon: data };
};
