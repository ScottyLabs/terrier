<script lang="ts">
  import { page } from "$app/state";
  import { api } from "$lib/api/client";
  import type { components } from "$lib/api/schema";

  type Application = components["schemas"]["Application"];

  let applications = $state<Application[] | null>(null);
  let failure = $state<string | null>(null);

  const messages: Record<number, string> = {
    401: "Sign in to view applications.",
    403: "You don't have access to this hackathon's applications.",
    404: "This hackathon doesn't exist or is no longer active.",
  };

  async function load(slug: string) {
    applications = null;
    failure = null;

    try {
      const { data, response } = await api.GET("/api/hackathons/{slug}/applications", {
        params: { path: { slug } },
      });

      if (data) applications = data.applications;
      else failure = messages[response.status] ?? "Couldn't load applications. Try again.";
    } catch {
      failure = "Couldn't reach the server. Check your connection and try again.";
    }
  }

  $effect(() => {
    void load(page.params.slug ?? "");
  });

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
</script>

<h1>Applications</h1>

{#if failure}
  <p role="alert">{failure}</p>
{:else if applications === null}
  <p role="status">Loading applications...</p>
{:else if applications.length === 0}
  <p role="status">No submitted applications yet.</p>
{:else}
  <div class="table">
    <table>
      <thead>
        <tr>
          <th scope="col">Applicant ID</th>
          <th scope="col">Status</th>
          <th scope="col">Submitted</th>
        </tr>
      </thead>
      <tbody>
        {#each applications as application (application.id)}
          <tr>
            <td class="id">{application.user_id}</td>
            <td class="status">{application.status}</td>
            <td>{application.submitted_at ? formatTime(application.submitted_at) : ""}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}

<style>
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

  .id {
    font-family: var(--font-mono);
  }

  td {
    font-variant-numeric: tabular-nums;
  }

  .status {
    text-transform: capitalize;
  }
</style>
