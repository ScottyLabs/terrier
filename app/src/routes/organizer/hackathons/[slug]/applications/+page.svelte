<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { api } from "$lib/api/client";
  import type { components } from "$lib/api/schema";

  type Application = components["schemas"]["Application"];

  const statuses = ["pending", "accepted", "waitlisted", "rejected"];

  let applications = $state<Application[] | null>(null);
  let failure = $state<string | null>(null);

  const slug = $derived(page.params.slug ?? "");
  const status = $derived(page.url.searchParams.get("status") ?? "");

  const messages: Record<number, string> = {
    400: "That status filter isn't valid.",
    401: "Sign in to view applications.",
    403: "You don't have access to this hackathon's applications.",
    404: "This hackathon doesn't exist or is no longer active.",
  };

  async function load(slug: string, status: string) {
    applications = null;
    failure = null;

    try {
      const { data, response } = await api.GET("/api/hackathons/{slug}/applications", {
        params: { path: { slug }, query: status ? { status } : {} },
      });

      if (data) applications = data.applications;
      else failure = messages[response.status] ?? "Couldn't load applications. Try again.";
    } catch {
      failure = "Couldn't reach the server. Check your connection and try again.";
    }
  }

  $effect(() => {
    void load(slug, status);
  });

  function filter(event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value;
    const url = new URL(page.url);
    if (value) url.searchParams.set("status", value);
    else url.searchParams.delete("status");
    void goto(url, { replaceState: true, keepFocus: true, noScroll: true });
  }

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
</script>

<h1>Applications</h1>

<label class="filter">
  Status
  <select value={status} onchange={filter}>
    <option value="">All submitted</option>
    {#each statuses as option (option)}
      <option value={option}>{option[0].toUpperCase() + option.slice(1)}</option>
    {/each}
  </select>
</label>

{#if failure}
  <p role="alert">{failure}</p>
{:else if applications === null}
  <p role="status">Loading applications...</p>
{:else if applications.length === 0}
  <p role="status">
    {status ? `No ${status} applications.` : "No submitted applications yet."}
  </p>
{:else}
  <div class="table">
    <table>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Email</th>
          <th scope="col">Status</th>
          <th scope="col">Submitted</th>
        </tr>
      </thead>
      <tbody>
        {#each applications as application (application.id)}
          <tr>
            <td><a href="{application.user_id}/">{application.applicant.display_name}</a></td>
            <td>{application.applicant.email}</td>
            <td class="status">{application.status}</td>
            <td>{application.submitted_at ? formatTime(application.submitted_at) : ""}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}

<style>
  .filter {
    display: inline-block;
    margin: 0 0 1.5rem;
  }

  select {
    display: block;
    min-height: 2.75rem;
    margin-top: 0.25rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
  }

  .table {
    overflow-x: auto;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--border);
    text-align: left;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  th {
    color: var(--text-muted);
    font-weight: 600;
  }

  td {
    font-variant-numeric: tabular-nums;
  }

  td a {
    color: var(--text);
    font-weight: 600;
  }

  .status {
    text-transform: capitalize;
  }
</style>
