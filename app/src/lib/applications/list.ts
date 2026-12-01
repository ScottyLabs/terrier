import type { components } from "../api/schema.d.ts";

type Application = components["schemas"]["Application"];

/** Replaces the matching application in place. Applications that aren't listed are ignored. */
export function updateApplication(applications: Application[], changed: Application) {
  return applications.map((application) => (application.id === changed.id ? changed : application));
}

/** Applications with the given status, or all of them when it is empty. */
export function withStatus(applications: Application[], status: string) {
  return status
    ? applications.filter((application) => application.status === status)
    : applications;
}
