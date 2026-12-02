import { requireOrganizer } from "$lib/organizer-access";
import type { LayoutLoad } from "./$types";

export const prerender = false;
export const ssr = false;

export const load: LayoutLoad = async ({ params, url }) => {
  await requireOrganizer(url, params.slug);
};
