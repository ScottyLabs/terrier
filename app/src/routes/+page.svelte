<script lang="ts">
  import { onMount } from "svelte";

  const tartanHacksUrl = "https://tartanhacks.com/";

  onMount(() => {
    window.location.replace(tartanHacksUrl);
  });
</script>

<main>
  <p><a href={tartanHacksUrl}>Continue to TartanHacks</a></p>
</main>
