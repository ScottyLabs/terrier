<script lang="ts">
  import Brand from "$lib/components/Brand.svelte";
</script>

<main class="home">
  <h1><Brand /></h1>
  <p><a class="button" href="/api/auth/login" rel="external">Sign in</a></p>
  <p><a href="/api/auth/status" rel="external">Check sign-in status</a></p>
</main>

<style>
  .home {
    max-width: 30rem;
    margin: 0 auto;
    padding: 6rem 1.5rem;
    text-align: center;
  }

  h1 {
    margin-bottom: 2rem;
  }

  .button {
    display: inline-block;
    padding: 0.5rem 1.5rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
    text-decoration: none;
  }
</style>
