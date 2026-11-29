import { api } from "$lib/api/client";
import type { components } from "$lib/api/schema";

export type Session = {
  user: components["schemas"]["UserProfile"];
  csrfToken: string;
};

/** Returns the signed-in session, or `null` when nobody is signed in. */
export async function loadSession() {
  const { data, error } = await api.GET("/api/auth/status");

  if (error) {
    throw new Error(error.message);
  }

  if (!data.user || data.csrf_token === undefined || data.csrf_token === null) {
    return null;
  }

  return { user: data.user, csrfToken: data.csrf_token } satisfies Session;
}

/** Sign-in link that returns to the current page afterwards. */
export function loginUrl() {
  const here = `${location.pathname}${location.search}`;

  return `/api/auth/login?return_to=${encodeURIComponent(here)}`;
}
