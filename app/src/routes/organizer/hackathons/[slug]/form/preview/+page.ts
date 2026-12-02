import { loadOrganizerHackathon, requireOrganizer } from "$lib/organizer-access";
import type { PageLoad } from "./$types";

// The preview skips the organizer layout and checks access independently.
export const prerender = false;
export const ssr = false;

export const load: PageLoad = async ({ params, url }) => {
  await requireOrganizer(url, params.slug);
  return loadOrganizerHackathon(params.slug);
};
