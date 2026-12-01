<script lang="ts">
  import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

  let {
    id,
    labelId,
    text,
    readonly,
    errorId,
    onblur,
    onchange,
  }: {
    id: string;
    labelId: string;
    text: string;
    readonly: boolean;
    errorId?: string;
    onblur: () => void;
    onchange: (value: string) => void;
  } = $props();

  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const countries = getCountries().map((country) => ({
    country,
    name: names.of(country) ?? country,
    code: getCountryCallingCode(country),
  })).sort((a, b) => a.name.localeCompare(b.name));

  let selected = $state<CountryCode | "">("");
  const parsed = $derived(parsePhoneNumberFromString(text));
  const country = $derived(parsed?.country ?? selected);

  function changeCountry(next: CountryCode | "") {
    const previous = country ? `+${getCountryCallingCode(country)}` : "";
    selected = next;
    if (!next || !text) return;

    const number = parsed?.nationalNumber ??
      (previous && text.startsWith(previous) ? text.slice(previous.length).trim() : text);
    if (!number.startsWith("+")) onchange(`+${getCountryCallingCode(next)} ${number}`);
  }

  function edit(input: string) {
    const number = input.trimStart();
    onchange(country && number && !number.startsWith("+")
      ? `+${getCountryCallingCode(country)} ${number}`
      : input);
  }
</script>

<div class="phone">
  {#if !readonly}
    <select aria-label="Phone country code" value={country}
      onchange={(event) => changeCountry(event.currentTarget.value as CountryCode | "")}>
      <option value="">Country code</option>
      {#each countries as { country: option, name, code } (option)}
        <option value={option}>{name} (+{code})</option>
      {/each}
    </select>
  {/if}
  <input
    {id}
    type="tel"
    autocomplete="tel"
    aria-labelledby={labelId}
    aria-invalid={Boolean(errorId)}
    aria-describedby={errorId}
    value={text}
    {readonly}
    {onblur}
    oninput={(event) => edit(event.currentTarget.value)}
  />
</div>

<style>
  .phone {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
  }

  select, input {
    max-width: 100%;
  }

  input {
    flex: 1;
  }
</style>
