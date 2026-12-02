declare namespace App {
  // oxlint-disable-next-line eslint/no-redeclare -- SvelteKit augments App.Error through declaration merging.
  interface Error {
    detail?: string;
  }
}
