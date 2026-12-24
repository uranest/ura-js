import { e } from "./view.js";
import type { FieldOption } from "./form.js";

type BoundField = {
  type: string;
  value: () => any;
  set: (next: any) => void;
  options?: FieldOption[];
};

function optionValue(option: FieldOption) {
  return typeof option === "string" ? option : option.value;
}

function optionLabel(option: FieldOption) {
  return typeof option === "string" ? option : option.label;
}

export function Field(props: { of: BoundField; [key: string]: any }) {
  const field = props.of;
  const extra = { ...props };
  delete extra.of;

  if (field.type === "select") {
    return e(
      "select",
      {
        ...extra,
        value: field.value() ?? "",
        oninput: (event: Event) => field.set((event.target as HTMLSelectElement).value),
      },
      (field.options || []).map((option) =>
        e("option", { value: optionValue(option) }, optionLabel(option)),
      ),
    );
  }

  if (field.type === "textarea") {
    return e("textarea", {
      ...extra,
      value: field.value() ?? "",
      oninput: (event: Event) => field.set((event.target as HTMLTextAreaElement).value),
    });
  }

  if (field.type === "file") {
    return e("input", {
      ...extra,
      type: "file",
      oninput: (event: Event) => {
        const files = (event.target as HTMLInputElement).files;
        field.set(files && files[0] ? files[0] : null);
      },
    });
  }

  if (field.type === "checkbox") {
    return e("input", {
      ...extra,
      type: "checkbox",
      checked: !!field.value(),
      oninput: (event: Event) => field.set((event.target as HTMLInputElement).checked),
    });
  }

  return e("input", {
    ...extra,
    type: field.type || "text",
    value: field.value() ?? "",
    oninput: (event: Event) => {
      const raw = (event.target as HTMLInputElement).value;
      field.set(field.type === "number" ? Number(raw) : raw);
    },
  });
}
