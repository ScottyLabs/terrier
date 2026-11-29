import { api } from "$lib/api/client";
import type { components } from "$lib/api/schema";
import { canonicalAnswer } from "$lib/forms/answers";
import type { Answers } from "$lib/forms/types";

export const OFFLINE =
  "Terrier could not be reached. Your answers are still on this page; try again when you are back online.";

/** The answer errors in a 422 response to saving `sent`, keyed by question, with the answer each was about. */
export function answerErrors(error: components["schemas"]["ErrorResponse"], sent: Answers) {
  return Object.fromEntries(
    Object.entries(error.fields ?? {}).flatMap(([key, message]) => {
      const field = key.slice("data.".length);

      return key.startsWith("data.")
        ? [[field, { message, answer: canonicalAnswer(sent[field]) }]]
        : [];
    }),
  );
}

/** Loads the hackathon, whose form and deadline organizers can change while the page is open. */
export async function fetchHackathon(slug: string) {
  try {
    const result = await api.GET("/api/hackathons/{slug}", { params: { path: { slug } } });

    if (result.error) {
      const message =
        result.response.status === 404
          ? "This hackathon does not exist or is no longer active."
          : result.error.message;

      return { hackathon: null, message };
    }

    return { hackathon: result.data, message: null };
  } catch {
    return { hackathon: null, message: OFFLINE };
  }
}

/** Loads the hackathon and the applicant's application, which is `null` before the first save. */
export async function fetchApplication(slug: string, userId: string) {
  const found = await fetchHackathon(slug);

  if (found.hackathon === null) {
    return { ...found, application: null, status: null };
  }

  try {
    const result = await api.GET("/api/hackathons/{slug}/applications/{user_id}", {
      params: { path: { slug, user_id: userId } },
    });

    if (result.error && result.response.status !== 404) {
      return {
        hackathon: null,
        application: null,
        status: result.response.status,
        message: result.error.message,
      };
    }

    return {
      hackathon: found.hackathon,
      application: result.data ?? null,
      status: null,
      message: null,
    };
  } catch {
    return { hackathon: null, application: null, status: null, message: OFFLINE };
  }
}
