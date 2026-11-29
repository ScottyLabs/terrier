<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "$lib/api/client";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const hackathon = $derived(data.hackathon);
  const settings = $derived(hackathon.settings);

  const deadlines = $derived([
    { label: "Applications close", at: settings.application_deadline },
    { label: "Teams lock", at: settings.team_formation_deadline },
    { label: "Submissions close", at: settings.submission_deadline },
  ]);

  // Which stage the event is in, worked out from the deadlines.
  function phaseFor(now: Date) {
    if (now < new Date(settings.application_deadline)) return "Applications open";

    if (now < new Date(settings.team_formation_deadline)) return "Teams forming";

    if (now < new Date(settings.submission_deadline)) return "Submissions open";

    return "Submissions closed";
  }

  let now = $state(Date.now());
  const phase = $derived(phaseFor(new Date(now)));

  onMount(() => {
    const timer = setInterval(() => (now = Date.now()), 1_000);

    return () => clearInterval(timer);
  });

  // "in 6 days", "2 hours ago", in the organizer's language.
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

  function fromNow(iso: string) {
    const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);

    if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
    const hours = Math.round(minutes / 60);

    if (Math.abs(hours) < 48) return relative.format(hours, "hour");

    return relative.format(Math.round(hours / 24), "day");
  }

  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

  let total = $state<number | null>(null);
  let byStatus = $state<Record<string, number>>({});
  let applicationsError = $state("");
  let retry = $state<(() => void) | undefined>();

  $effect(() => {
    const slug = hackathon.slug;
    const request = new AbortController();
    retry = () => void loadApplications(slug, request.signal);
    void loadApplications(slug, request.signal);

    return () => request.abort();
  });

  async function loadApplications(slug: string, signal: AbortSignal) {
    total = null;
    byStatus = {};
    applicationsError = "";

    try {
      const { data: list, response } = await api.GET("/api/hackathons/{slug}/applications", {
        params: { path: { slug } },
        signal,
      });

      if (signal.aborted) return;

      if (!list) {
        applicationsError =
          response.status === 403 ? "You don't have access to applications." : "Couldn't load applications.";

        return;
      }

      const counts: Record<string, number> = {};

      for (const application of list.applications) {
        const status = application.status ?? "status hidden";
        counts[status] = (counts[status] ?? 0) + 1;
      }

      total = list.applications.length;
      byStatus = counts;
    } catch {
      if (!signal.aborted) applicationsError = "Couldn't load applications.";
    }
  }
</script>

<div class="page-head">
  <h1>{settings.name}</h1>
  <span class="pill">{phase}</span>
</div>

<div class="cards">
  <section class="card">
    <h2>Applications you can view</h2>
    {#if applicationsError}
      <p class="muted" role="alert">{applicationsError}</p>
      <button type="button" onclick={retry}>Try again</button>
    {:else if total === null}
      <p class="muted" role="status">Loading...</p>
    {:else}
      <p class="stat">{total}</p>
      {#if total === 0}
        <p class="muted">No applications are visible to you.</p>
      {:else}
        <ul class="rows">
          {#each Object.entries(byStatus) as [status, count] (status)}
            <li><span class="status">{status}</span><strong>{count}</strong></li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <section class="card">
    <h2>Deadlines</h2>
    <ul class="rows">
      {#each deadlines as deadline (deadline.label)}
        <li>
          <span>{deadline.label}</span>
          <span class="when">
            <strong>{fromNow(deadline.at)}</strong>
            <span class="muted">{dateFormat.format(new Date(deadline.at))}</span>
          </span>
        </li>
      {/each}
    </ul>
    <a class="card-link" href={`/organizer/hackathons/${hackathon.slug}/settings/`}>Edit deadlines</a>
  </section>
</div>

<style>
  .page-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .pill {
    padding: 0.35rem 1rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 12%, var(--bg));
    color: var(--accent);
    font-weight: 600;
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
  }

  .card {
    padding: 1.5rem 2rem 2rem;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .card h2 {
    margin: 0 0 1rem;
    font-size: 1.25rem;
  }

  .stat {
    margin: 0 0 1rem;
    font-size: 3rem;
    font-weight: 700;
    line-height: 1;
  }

  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .rows li {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.6rem 0;
    border-top: 1px solid var(--border);
  }

  .status {
    text-transform: capitalize;
  }

  .when {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .card-link {
    display: inline-block;
    margin-top: 1rem;
    color: var(--accent);
    font-weight: 600;
  }

  @media (max-width: 40rem) {
    .cards {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
