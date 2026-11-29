<script lang="ts">
  import { page } from "$app/state";
  import { api } from "$lib/api/client";
  import type { components } from "$lib/api/schema";
  import FormRenderer from "$lib/forms/FormRenderer.svelte";
  import type { AttachedFile } from "$lib/forms/types";

  type Application = components["schemas"]["ApplicationDetail"];

  let application = $state<Application | null>(null);
  let failure = $state<string | null>(null);

  const slug = $derived(page.params.slug ?? "");
  const userId = $derived(page.params.user_id ?? "");

  const messages: Record<number, string> = {
    400: "This applicant link isn't valid.",
    401: "Sign in to view this application.",
    403: "You don't have access to this hackathon's applications.",
    404: "This application doesn't exist or hasn't been submitted.",
  };

  async function load(slug: string, userId: string) {
    application = null;
    failure = null;

    try {
      const { data, response } = await api.GET("/api/hackathons/{slug}/applications/{user_id}", {
        params: { path: { slug, user_id: userId } },
      });

      if (data) application = data;
      else failure = messages[response.status] ?? "Couldn't load this application. Try again.";
    } catch {
      failure = "Couldn't reach the server. Check your connection and try again.";
    }
  }

  $effect(() => {
    void load(slug, userId);
  });

  const files = $derived(
    Object.fromEntries(
      (application?.files ?? []).map((file) => [
        file.id,
        {
          filename: file.filename,
          href: `/api/hackathons/${encodeURIComponent(slug)}/applications/${userId}/files/${file.id}`,
        } satisfies AttachedFile,
      ]),
    ),
  );

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
</script>

<p><a href="../">Back to applications</a></p>

{#if failure}
  <p role="alert">{failure}</p>
{:else if application === null}
  <p role="status">Loading application...</p>
{:else}
  <h1>{application.applicant.display_name}</h1>

  <dl>
    <dt>Email</dt>
    <dd>{application.applicant.email}</dd>
    <dt>Status</dt>
    <dd class="status">{application.status}</dd>
    {#if application.submitted_at}
      <dt>Submitted</dt>
      <dd>{formatTime(application.submitted_at)}</dd>
    {/if}
    {#if application.confirmation_deadline}
      <dt>Confirm by</dt>
      <dd>{formatTime(application.confirmation_deadline)}</dd>
    {/if}
  </dl>

  <section>
    <h2>Answers</h2>
    {#if application.submitted_form_schema}
      <FormRenderer
        form={application.submitted_form_schema}
        answers={application.data}
        readonly
        {files}
      />
    {:else}
      <p role="status">No submitted answers.</p>
    {/if}
  </section>
{/if}

<style>
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.5rem 1.5rem;
    margin: 0 0 2rem;
    padding: 1.5rem 2rem;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  dt {
    color: var(--text-muted);
    font-weight: 600;
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }

  .status {
    text-transform: capitalize;
  }

  a {
    color: var(--text);
  }
</style>
