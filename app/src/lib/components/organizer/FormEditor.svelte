<!-- should use same imported types later -->
<script lang="ts">
    import type { Form, Field, FieldType, FileField, FileFields } from "./form-editor";
    import { FILE_TYPES, BYTES_PER_MIB, DEFAULT_FILE_SIZE, MAX_FILE_SIZE, 
            isChoiceType, validateForm } from "./form-editor";

    let {
        schema = $bindable(),
        fileFields = $bindable(),
    }: {
        schema: Form;
        fileFields: FileFields;
    } = $props();

    let fields = $derived(schema.fields ?? []);

    function generateId(prefix: string = "q"): string {
        return prefix + "_" + crypto.randomUUID().replaceAll("-", "");
    }

    function addField() {
        schema.fields ??= [];

        schema.fields.push({
            id: generateId(),
            label: "",
            type: "text",
            required: false,
        });
    }

    function removeField(id: string) {
        schema.fields = fields.filter(
            (field) => field.id !== id
        );

        delete fileFields[id];
    }

    function moveField(index: number, direction: -1 | 1) {
        const newIndex = index + direction;

        if (newIndex < 0 || newIndex >= fields.length) {
            return;
        }

        const temp = fields[index];
        fields[index] = fields[newIndex];
        fields[newIndex] = temp;
    }

    function changeFieldType(field: Field, type: FieldType) {
        const previousType = field.type;

        field.type = type;

        if (isChoiceType(type)) {
            if (field.options === undefined) {
                field.options = [];
            }
        } else {
            delete field.options;
        }

        if (type === "file" && fileFields[field.id] === undefined) {
            fileFields[field.id] = {
                types: ["application/pdf"],
                max_bytes: DEFAULT_FILE_SIZE,
            };
        } else if (previousType === "file" && type !== "file") {
            delete fileFields[field.id];
        }
    }

    function addOption(field: Field) {
        if (!isChoiceType(field.type)) {
            return;
        }

        if (field.options === undefined) {
            field.options = [];
        }

        field.options.push({
            id: generateId("opt"),
            label: "",
        });
    }

    function removeOption(field: Field, optionId: string) {
        if (field.options === undefined) {
            return;
        }

        field.options = field.options.filter(
            (option) => option.id !== optionId
        );
    }

    function toggleFileType(config: FileField, type: string) {
        if (config.types.includes(type)) {
            config.types = config.types.filter(
                (value) => value !== type
            );
        } else if (type === "*/*") {
            config.types = ["*/*"];
        } else {
            config.types = [
                ...config.types.filter((value) => value !== "*/*"),
                type,
            ];
        }
    }

    function changeFileSize(config: FileField, size: number) {
        config.max_bytes = Number.isFinite(size)
            ? Math.round(size * BYTES_PER_MIB)
            : 0;
    }

    let errors = $derived(validateForm(schema, fileFields));
</script>


<h1>Application Form Editor</h1>

<p>{fields.length} questions</p>

{#each fields as field, index (field.id)}
    <fieldset>
        <legend>Question {index + 1}</legend>

        <label>
            Question:
            <input type="text" bind:value={field.label} />
        </label>
        <label>
            Input type:
            <select
                value={field.type}
                onchange={(event) =>
                    changeFieldType(field, event.currentTarget.value as FieldType)}
            >
                <option value="text">Short text</option>
                <option value="long_text">Long text</option>
                <option value="email">Email</option>
                <option value="url">URL</option>
                <option value="integer">Integer (whole number)</option>
                <option value="number">Number (decimal allowed)</option>
                <option value="single_choice">Single choice</option>
                <option value="multi_choice">Multiple choice</option>
                <option value="checkbox">Checkbox</option>
                <option value="file">File upload</option>
            </select>
        </label>

        {#if isChoiceType(field.type)}
            <div>
                <h4>Options</h4>

                {#each field.options ?? [] as option, optionIndex (option.id)}
                    <div>
                        <label>
                            Option {optionIndex + 1}:
                            <input
                                type="text"
                                bind:value={option.label}
                                placeholder="Enter an option"
                            />
                        </label>

                        <button
                            type="button"
                            onclick={() => removeOption(field, option.id)}
                        >
                            Remove option
                        </button>

                        {#each errors.filter(
                            (error) => error.fieldIndex === index &&
                                error.optionIndex === optionIndex
                        ) as error}
                            <p>{error.message}</p>
                        {/each}
                    </div>
                {/each}

                <button
                    type="button"
                    onclick={() => addOption(field)}
                >
                    + Add option
                </button>
            </div>
        {/if}

        {#if field.type === "file"}
            {@const config = fileFields[field.id]}

            {#if config !== undefined}
                <div>
                    <h4>Accepted file types</h4>

                    {#each FILE_TYPES as fileType (fileType.value)}
                        <label>
                            <input
                                type="checkbox"
                                checked={config.types.includes(fileType.value)}
                                onchange={() =>
                                    toggleFileType(config, fileType.value)}
                            />
                            {fileType.label}
                        </label>
                    {/each}

                    <label>
                        Maximum file size (MiB):
                        <input
                            type="number"
                            min={1 / BYTES_PER_MIB}
                            max={MAX_FILE_SIZE / BYTES_PER_MIB}
                            step="any"
                            value={config.max_bytes === 0
                                ? ""
                                : config.max_bytes / BYTES_PER_MIB}
                            oninput={(event) =>
                                changeFileSize(config, event.currentTarget.valueAsNumber)}
                        />
                    </label>
                </div>
            {:else}
                <button
                    type="button"
                    onclick={() => changeFieldType(field, "file")}
                >
                    Initialize file settings
                </button>
            {/if}
        {/if}

        <label>
            <input type="checkbox" bind:checked={field.required} />
            Required
        </label>

        <button
            type="button"
            onclick={() => moveField(index, -1)}
            disabled={index === 0}
        >
            Move up
        </button>

        <button
            type="button"
            onclick={() => moveField(index, 1)}
            disabled={index === fields.length - 1}
        >
            Move down
        </button>

        <button type="button" onclick={() => removeField(field.id)}>
            Remove question
        </button>

        {#each errors.filter(
            (error) => error.fieldIndex === index &&
                error.optionIndex === undefined
        ) as error}
            <p>{error.message}</p>
        {/each}

        {#each errors.filter((error) => error.fieldIndex === -1) as error}
            <p role="alert">{error.message}</p>
        {/each}
    </fieldset>
{/each}

<button type="button" onclick={addField}>
    + Add question
</button>