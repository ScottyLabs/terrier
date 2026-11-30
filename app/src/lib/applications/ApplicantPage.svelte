<!-- Page frame shared by the application page and the organizer's full preview,
     so the preview matches what applicants see. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Brand from "$lib/components/Brand.svelte";

  let { hackathonName, children }: { hackathonName?: string; children: Snippet } = $props();
</script>

<div class="backdrop">
  <div class="applicant">
    <header class="topbar">
      <Brand section={hackathonName} />
    </header>
    <main class="panel">
      {@render children()}
    </main>
  </div>
</div>

<style>
  .backdrop {
    min-height: 100vh;
    background: var(--card);
  }

  .applicant {
    box-sizing: border-box;
    max-width: 48rem;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
  }

  .topbar {
    margin-bottom: 2rem;
    padding-bottom: 0.75rem;
    background: var(--brand-gradient) bottom / 100% 2px no-repeat;
  }

  .panel {
    padding: 2.5rem;
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .panel :global(h1) {
    margin: 0;
  }

  .panel :global(legend) {
    padding: 0;
    font-weight: 500;
  }

  .panel :global(label) {
    font-weight: 500;
  }

  @media (max-width: 40rem) {
    .applicant {
      padding: 1.5rem 1rem 3rem;
    }

    .panel {
      padding: 1.5rem;
      border-radius: var(--radius);
    }
  }
</style>
