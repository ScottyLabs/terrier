<script lang="ts">
  import { Editor } from "@tiptap/core";
  import { Markdown } from "@tiptap/markdown";
  import StarterKit from "@tiptap/starter-kit";
  import { onMount } from "svelte";

  let { value = $bindable(), label, block = false }: {
    value: string;
    label: string;
    block?: boolean;
  } = $props();

  let mount: HTMLDivElement;
  let editor = $state.raw<Editor>();
  let lastValue = "";
  let toolbarState = $state({ bold: false, italic: false, bullets: false, numbered: false, link: false });
  let showLink = $state(false);
  let url = $state("");
  let linkError = $state("");

  function updateToolbar(instance: Editor) {
    toolbarState = {
      bold: instance.isActive("bold"),
      italic: instance.isActive("italic"),
      bullets: instance.isActive("bulletList"),
      numbered: instance.isActive("orderedList"),
      link: instance.isActive("link"),
    };
  }

  onMount(() => {
    lastValue = value;
    const instance = new Editor({
      element: mount,
      content: value,
      contentType: "markdown",
      enableInputRules: false,
      extensions: [
        StarterKit.configure({
          blockquote: false,
          code: false,
          codeBlock: false,
          heading: false,
          horizontalRule: false,
          orderedList: block ? {} : false,
          strike: false,
          underline: false,
          bulletList: block ? {} : false,
          listItem: block ? {} : false,
          hardBreak: block ? {} : false,
          link: block ? { openOnClick: false, autolink: false, linkOnPaste: false } : false,
        }),
        Markdown,
      ],
      editorProps: {
        attributes: {
          role: "textbox",
          "aria-label": label,
          "aria-multiline": String(block),
          "data-rich-editor": "",
        },
        handleKeyDown: (_, event) => !block && event.key === "Enter",
        handlePaste: (view, event) => {
          if (block || !event.clipboardData) return false;
          const text = event.clipboardData.getData("text/plain").replace(/\s*\r?\n\s*/gu, " ");
          view.dispatch(view.state.tr.insertText(text));
          return true;
        },
      },
      onUpdate: ({ editor: instance }) => {
        lastValue = instance.isEmpty ? "" : instance.getMarkdown();
        value = lastValue;
      },
      onTransaction: ({ editor: instance }) => updateToolbar(instance),
    });
    editor = instance;
    return () => instance.destroy();
  });

  $effect(() => {
    if (editor && lastValue !== value) {
      lastValue = value;
      editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    }
  });

  function editLink() {
    url = editor?.getAttributes("link").href ?? "";
    linkError = "";
    showLink = !showLink;
  }

  function saveLink() {
    const href = url.trim();
    if (!/^https?:\/\/[^\s]+$/iu.test(href) || !URL.canParse(href)) {
      linkError = "Enter a valid HTTP or HTTPS URL.";
      return;
    }
    if (!editor) return;
    if (editor.state.selection.empty && !editor.isActive("link")) {
      editor.chain().focus().insertContent({
        type: "text",
        text: href,
        marks: [{ type: "link", attrs: { href } }],
      }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    showLink = false;
  }
</script>

<div class="rich-editor" class:block>
  <div class="formatting" role="group" aria-label="{label} formatting">
    <button type="button" class="bold" aria-pressed={toolbarState.bold} onclick={() => editor?.chain().focus().toggleBold().run()}>Bold</button>
    <button type="button" class="italic" aria-pressed={toolbarState.italic} onclick={() => editor?.chain().focus().toggleItalic().run()}>Italic</button>
    {#if block}
      <button type="button" aria-pressed={toolbarState.bullets} onclick={() => editor?.chain().focus().toggleBulletList().run()}>Bullets</button>
      <button type="button" aria-pressed={toolbarState.numbered} onclick={() => editor?.chain().focus().toggleOrderedList().run()}>Numbered list</button>
      <button type="button" aria-expanded={showLink} onclick={editLink}>Link</button>
    {/if}
  </div>
  {#if showLink}
    <div class="link-entry">
      <label>Link URL <input type="url" placeholder="https://" bind:value={url} /></label>
      <button type="button" onclick={saveLink}>Apply link</button>
      {#if toolbarState.link}
        <button type="button" onclick={() => {
          editor?.chain().focus().extendMarkRange("link").unsetLink().run();
          showLink = false;
        }}>Remove link</button>
      {/if}
      {#if linkError}<p role="alert">{linkError}</p>{/if}
    </div>
  {/if}
  <div bind:this={mount}></div>
</div>

<style>
  .rich-editor {
    min-width: 0;
    margin-top: .5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .rich-editor:focus-within {
    border-color: var(--accent);
  }

  .formatting,
  .link-entry {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: .35rem;
    padding: .375rem;
    border-bottom: 1px solid var(--border);
  }

  .formatting button {
    padding: .35rem .6rem;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--text);
    font-size: .875rem;
  }

  .formatting button[aria-pressed="true"],
  .formatting button[aria-expanded="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .bold { font-weight: 700; }
  .italic { font-style: italic; }

  .link-entry label {
    flex: 1 1 12rem;
    min-width: 0;
    margin: 0;
  }

  .rich-editor :global(.tiptap) {
    min-height: 2.75rem;
    padding: .625rem .75rem;
    outline: none;
    overflow-wrap: anywhere;
  }

  .rich-editor.block :global(.tiptap) {
    min-height: 6rem;
  }

  .rich-editor :global(.tiptap > :first-child) { margin-top: 0; }
  .rich-editor :global(.tiptap > :last-child) { margin-bottom: 0; }
</style>
