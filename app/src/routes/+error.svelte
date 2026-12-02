<script lang="ts">
  import { page } from "$app/state";
  import scottylabsDog from "$lib/assets/scottylabs-dog-only.svg";
  import Brand from "$lib/components/Brand.svelte";

  const title = $derived(page.error?.message ?? "Something went wrong");
</script>

<svelte:head>
  <title>{title} | Terrier</title>
</svelte:head>

<div class="frame">
  <header class="topbar">
    <Brand />
    <img src={scottylabsDog} alt="" />
  </header>

  <main class="sheet">
    <p class="status">{page.status}</p>
    <div class="content">
      <h1>{title}</h1>
      {#if page.error?.detail}
        <p class="description">{page.error.detail}</p>
      {/if}
      <div class="links">
        {#if page.status >= 500}
          <a class="primary" href={page.url.pathname + page.url.search} data-sveltekit-reload>Try again</a>
          <a href="/">Back to home</a>
        {:else}
          <a class="primary" href="/">Back to home</a>
        {/if}
      </div>
    </div>
  </main>
</div>

<style>
  .frame {
    box-sizing: border-box;
    max-width: 71.5rem;
    margin: 0 auto;
    padding: 2rem 2rem 4rem;
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 2rem;
    padding-bottom: 0.75rem;
    background: var(--brand-gradient) bottom / 100% 2px no-repeat;
  }

  .topbar img {
    display: block;
    width: auto;
    height: 4rem;
  }

  .sheet {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: clamp(2rem, 6vw, 5rem);
    padding: clamp(2rem, 6vw, 5rem);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .status {
    grid-column: 2;
    grid-row: 1;
    margin: 0;
    padding-inline-start: clamp(2rem, 5vw, 4rem);
    border-inline-start: 1px solid var(--border);
    color: var(--accent);
    font: 500 clamp(3rem, 10vw, 8rem) / 1 var(--font-mono);
    letter-spacing: -0.07em;
  }

  .content {
    grid-column: 1;
    grid-row: 1;
  }

  h1 {
    margin: 0;
    font-size: clamp(2rem, 5vw, 3.5rem);
    line-height: 1.08;
    text-wrap: balance;
  }

  .description {
    max-width: 34ch;
    margin: 0.85rem 0 0;
    color: var(--text-muted);
    font-size: 1.0625rem;
    line-height: 1.55;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem;
    margin-top: 1.75rem;
  }

  .primary {
    padding: 0.6rem 1.25rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
    text-decoration: none;
  }

  .primary:hover {
    text-decoration: underline;
  }

  @media (max-width: 40rem) {
    .frame {
      padding: 1.5rem 1rem 3rem;
    }

    .topbar {
      margin-bottom: 1.25rem;
    }

    .topbar img {
      height: 3rem;
    }

    .sheet {
      grid-template-columns: 1fr;
      gap: 1.25rem;
      padding: 1.5rem;
    }

    .status,
    .content {
      grid-column: auto;
      grid-row: auto;
    }

    .status {
      padding: 0;
      border: 0;
    }
  }
</style>
