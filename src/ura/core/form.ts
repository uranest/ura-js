import { useState } from "./view.js";

export type FieldType = "text" | "email" | "password" | "number" | "checkbox" | "select" | "date" | "textarea" | "file";

export type FieldOption = string | { value: string; label: string };

export type FieldSpec<T = any> = {
  type: FieldType;
  value: T;
  required?: boolean;
  options?: FieldOption[];
};

export type FormFields<S extends Record<string, FieldSpec>> = {
  [K in keyof S]: {
    type: S[K]["type"];
    required: boolean;
    options: FieldOption[];
    value: () => S[K]["value"];
    set: (next: S[K]["value"]) => void;
  };
};

export type FormValues<S extends Record<string, FieldSpec>> = {
  [K in keyof S]: S[K]["value"];
};

export type FormErrors<S extends Record<string, FieldSpec>> = Partial<Record<keyof S & string, string>>;

function initialValues<S extends Record<string, FieldSpec>>(spec: S): FormValues<S> {
  const values = {} as FormValues<S>;
  for (const name of Object.keys(spec) as (keyof S & string)[]) {
    values[name] = spec[name].value;
  }
  return values;
}

function empty(value: unknown) {
  if (typeof value === "boolean") return !value;
  if (typeof value === "number") return Number.isNaN(value);
  if (typeof File !== "undefined" && value instanceof File) return false;
  return String(value ?? "").trim() === "";
}

export function useForm<S extends Record<string, FieldSpec>>(spec: S) {
  const initial = initialValues(spec);
  const { value: values, set: setValues } = useState(initial) as {
    value: () => FormValues<S>;
    set: (next: FormValues<S>) => void;
  };
  const { value: errors, set: setErrors } = useState({}) as {
    value: () => FormErrors<S>;
    set: (next: FormErrors<S>) => void;
  };

  const set = (name: keyof S & string, next: S[typeof name]["value"]) => {
    setValues({ ...values(), [name]: next });
  };

  const form = {} as FormFields<S>;
  for (const name of Object.keys(spec) as (keyof S & string)[]) {
    const field = spec[name];
    form[name] = {
      type: field.type,
      required: !!field.required,
      options: field.options || [],
      value: () => values()[name],
      set: (next) => set(name, next),
    };
  }

  const check = () => {
    const next: FormErrors<S> = {};
    for (const name of Object.keys(spec) as (keyof S & string)[]) {
      if (spec[name].required && empty(values()[name])) next[name] = "required";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (onValid: (fields: FormValues<S>) => any) => (event?: Event) => {
    event?.preventDefault?.();
    if (!check()) return;
    return onValid(values());
  };

  const reset = (next: FormValues<S> = initial) => {
    setValues({ ...next });
    setErrors({});
  };

  return { form, values, errors, set, submit, reset };
}
