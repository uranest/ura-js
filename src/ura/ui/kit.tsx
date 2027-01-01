import Ura, { Field, useRef, useState } from "ura";
import {
  Keys,
  kitClass,
  kitData,
  iconOf,
  portalRoot,
  rovingIndex,
  trapFocus,
  useControllable,
} from "./core.js";

export { iconGroups, iconNames, iconOf, icons } from "./core.js";

function look(props: any) {
  const data = kitData(props);
  return {
    "data-variant": data.variant,
    "data-tone": data.tone,
    "data-size": data.size,
  };
}

export function Button(props: any, children: any) {
  const Tag = props.as || "button";
  return (
    <Tag
      class={kitClass("ura-btn", props)}
      {...look(props)}
      data-disabled={props.disabled ? "" : undefined}
      disabled={props.disabled}
      type={Tag === "button" ? props.type || "button" : undefined}
      href={props.href}
      target={props.target}
      onclick={props.onclick}
    >
      {props.start}
      {children}
      {props.end}
    </Tag>
  );
}

export function Input(props: any) {
  const { value, set } = useControllable({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  return (
    <input
      class={kitClass("ura-input", props)}
      {...look(props)}
      type={props.type || "text"}
      value={value()}
      placeholder={props.placeholder}
      disabled={props.disabled}
      name={props.name}
      oninput={(event: any) => set(event.target.value)}
    />
  );
}

export function Textarea(props: any) {
  const { value, set } = useControllable({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  return (
    <textarea
      class={kitClass("ura-textarea", props)}
      data-size={kitData(props).size}
      value={value()}
      placeholder={props.placeholder}
      disabled={props.disabled}
      oninput={(event: any) => set(event.target.value)}
    />
  );
}

export function Label(props: any, children: any) {
  return (
    <label class={kitClass("ura-label", props)} for={props.for || props.htmlFor}>
      {children}
    </label>
  );
}

export function Checkbox(props: any, children: any) {
  const { value, set } = useControllable({
    value: props.checked,
    defaultValue: !!props.defaultChecked,
    onChange: props.onChange,
  });
  return (
    <label class={kitClass("ura-check", props)}>
      <input
        type="checkbox"
        checked={!!value()}
        disabled={props.disabled}
        onchange={(event: any) => set(event.target.checked)}
      />
      <span>{children}</span>
    </label>
  );
}

export function Radio(props: any, children: any) {
  return (
    <label class={kitClass("ura-radio", props)}>
      <input
        type="radio"
        name={props.name}
        value={props.value}
        checked={props.checked}
        disabled={props.disabled}
        onchange={props.onchange}
      />
      <span>{children}</span>
    </label>
  );
}

export function Switch(props: any) {
  const { value, set } = useControllable({
    value: props.checked,
    defaultValue: !!props.defaultChecked,
    onChange: props.onChange,
  });
  const on = !!value();
  return (
    <button
      class={kitClass("ura-switch", props)}
      role="switch"
      aria-checked={on ? "true" : "false"}
      data-state={on ? "on" : "off"}
      type="button"
      aria-label={props.label || props["aria-label"]}
      onclick={() => set(!on)}
    >
      <span class="ura-switch-thumb"></span>
      <span class="ura-switch-label">
        {on ? props.onIcon || props.onLabel || "On" : props.offIcon || props.offLabel || "Off"}
      </span>
    </button>
  );
}

export function Badge(props: any, children: any) {
  return (
    <span class={kitClass("ura-badge", props)} data-variant={props.variant || "soft"} data-tone={kitData(props).tone}>
      {children}
    </span>
  );
}

export function Avatar(props: any) {
  const label = props.alt || props.name || "";
  return (
    <span class={kitClass("ura-avatar", props)} data-size={kitData(props).size}>
      {props.src ? <img src={props.src} alt={label} /> : <span>{(label || "?").slice(0, 1)}</span>}
    </span>
  );
}

export function Spinner(props: any) {
  return <span class={kitClass("ura-spinner", props)} data-size={kitData(props).size} role="status" aria-label={props.label || "Loading"} />;
}

export function Divider(props: any) {
  return <hr class={kitClass("ura-divider", props)} data-orient={props.orient || "horizontal"} />;
}

export function Icon(props: any, children: any) {
  const node = iconOf(props.name);
  if (!node) {
    return (
      <span class={kitClass("ura-icon", props)} data-size={kitData(props).size} aria-hidden={props.label ? undefined : "true"} aria-label={props.label}>
        {children || props.name || "•"}
      </span>
    );
  }
  return (
    <svg
      class={kitClass("ura-icon", props)}
      data-size={kitData(props).size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={props.stroke || 1.8}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden={props.label ? undefined : "true"}
      aria-label={props.label}
    >
      {node.map(([tag, attrs]: [string, Record<string, string>], index: number) =>
        Ura.e(tag, { ...attrs, key: String(index) }),
      )}
    </svg>
  );
}

export function FormField(props: any, children: any) {
  return (
    <label class={kitClass("ura-form-field", props)}>
      <Ura.if cond={!!props.label}>
        <span class="ura-label">{props.label}</span>
      </Ura.if>
      {props.of ? <Field of={props.of} /> : children}
      <Ura.if cond={!!props.error}>
        <span class="ura-field-error">{props.error}</span>
      </Ura.if>
    </label>
  );
}

export function InputGroup(props: any, children: any) {
  return <div class={kitClass("ura-input-group", props)}>{children}</div>;
}

export function SearchInput(props: any) {
  return (
    <InputGroup>
      <Icon name="Search" />
      <Input {...props} type="search" />
    </InputGroup>
  );
}

export function Select(props: any) {
  const options = props.options || [];
  const { value, set } = useControllable({
    value: props.value,
    defaultValue: props.defaultValue ?? options[0]?.value ?? options[0] ?? "",
    onChange: props.onChange,
  });
  const { value: open, set: setOpen } = useState(false);
  const { value: active, set: setActive } = useState(0);
  const labels = options.map((option: any) => (typeof option === "string" ? option : option.label));
  const values = options.map((option: any) => (typeof option === "string" ? option : option.value));
  const current = Math.max(0, values.indexOf(value()));

  const choose = (index: number) => {
    set(values[index]);
    setOpen(false);
  };

  return (
    <div class={kitClass("ura-select", props)}>
      <button
        class="ura-btn"
        data-variant="outline"
        type="button"
        aria-expanded={open() ? "true" : "false"}
        onclick={() => setOpen(!open())}
        onkeydown={(event: KeyboardEvent) => {
          if (event.key === Keys.down || event.key === Keys.enter) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {labels[current] || props.placeholder || "Select"}
      </button>
      <Ura.if cond={open()}>
        <ul
          class="ura-select-list"
          role="listbox"
          tabindex="0"
          onkeydown={(event: KeyboardEvent) => {
            const next = rovingIndex(active(), event.key, values.length);
            setActive(next);
            if (event.key === Keys.enter) choose(next);
            if (event.key === Keys.escape) setOpen(false);
          }}
        >
          <Ura.loop on={labels}>
            {(label: string, index: number) => (
              <li
                key={values[index]}
                role="option"
                aria-selected={index === current ? "true" : "false"}
                data-active={index === active() ? "" : undefined}
                onclick={() => choose(index)}
              >
                {label}
              </li>
            )}
          </Ura.loop>
        </ul>
      </Ura.if>
    </div>
  );
}

export function Combobox(props: any) {
  const { value, set } = useControllable({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const options = (props.options || []).filter((option: any) =>
    String(typeof option === "string" ? option : option.label)
      .toLowerCase()
      .includes(String(value()).toLowerCase()),
  );
  return (
    <div class={kitClass("ura-combobox", props)}>
      <Input value={value()} onChange={set} placeholder={props.placeholder} />
      <ul class="ura-select-list">
        <Ura.loop on={options}>
          {(option: any) => {
            const label = typeof option === "string" ? option : option.label;
            const next = typeof option === "string" ? option : option.value;
            return (
              <li key={next} onclick={() => set(next)}>
                {label}
              </li>
            );
          }}
        </Ura.loop>
      </ul>
    </div>
  );
}

export function AlertBanner(props: any, children: any) {
  return (
    <div class={kitClass("ura-alert", props)} data-tone={props.tone || "primary"} role="status">
      {children}
    </div>
  );
}

export function Tooltip(props: any, children: any) {
  const { value: open, set } = useState(false);
  return (
    <span class={kitClass("ura-tooltip", props)} onmouseenter={() => set(true)} onmouseleave={() => set(false)}>
      {children}
      <Ura.if cond={open()}>
        <span class="ura-tooltip-tip" role="tooltip">
          {props.text}
        </span>
      </Ura.if>
    </span>
  );
}

export function Card(props: any, children: any) {
  return (
    <article class={kitClass("ura-card", props)} data-variant={props.variant || "soft"}>
      <Ura.if cond={!!props.title}>
        <h3>{props.title}</h3>
      </Ura.if>
      {children}
    </article>
  );
}

export function Pagination(props: any) {
  const page = props.page || 1;
  const pages = props.pages || 1;
  return (
    <div class={kitClass("ura-pagination", props)}>
      <Button variant="outline" disabled={page <= 1} onclick={() => props.onChange?.(page - 1)}>
        {props.prev || "Prev"}
      </Button>
      <span>
        {page} / {pages}
      </span>
      <Button variant="outline" disabled={page >= pages} onclick={() => props.onChange?.(page + 1)}>
        {props.next || "Next"}
      </Button>
    </div>
  );
}

export function Tabs(props: any) {
  const items = props.items || [];
  const { value, set } = useControllable({
    value: props.value,
    defaultValue: props.defaultValue ?? items[0]?.id ?? 0,
    onChange: props.onChange,
  });
  const seen = useRef(value());
  const from = items.findIndex((item: any) => item.id === seen.ref.current);
  const to = items.findIndex((item: any) => item.id === value());
  const dir = to < from ? "prev" : "next";
  seen.ref.current = value();
  return (
    <div class={kitClass("ura-tabs", props)} data-dir={dir}>
      <div class="ura-tab-list" role="tablist">
        <Ura.loop on={items}>
          {(item: any) => (
            <button
              key={item.id}
              class="ura-tab"
              role="tab"
              aria-selected={item.id === value() ? "true" : "false"}
              onclick={() => set(item.id)}
            >
              {item.label}
            </button>
          )}
        </Ura.loop>
      </div>
      <div class="ura-tab-panel" role="tabpanel">
        <Ura.loop on={items}>
          {(item: any) => (
            <div
              key={item.id}
              class="ura-tab-pane"
              data-active={item.id === value() ? "true" : "false"}
              aria-hidden={item.id === value() ? "false" : "true"}
            >
              {typeof item.panel === "function" ? item.panel() : item.panel}
            </div>
          )}
        </Ura.loop>
      </div>
    </div>
  );
}

export function Table(props: any, children: any) {
  return (
    <table class={kitClass("ura-table", props)}>
      {children}
    </table>
  );
}

export function Toolbar(props: any, children: any) {
  return <div class={kitClass("ura-toolbar", props)}>{children}</div>;
}

export function FilterBar(props: any, children: any) {
  return <div class={kitClass("ura-filter", props)}>{children}</div>;
}

export function Row(props: any, children: any) {
  return (
    <tr class={kitClass("ura-row", props)} onclick={props.onclick}>
      {children}
    </tr>
  );
}

export function DataTable(props: any) {
  const columns = props.columns || [];
  const rows = props.rows || [];
  const { value: query, set: setQuery } = useState("");
  const { value: page, set: setPage } = useState(1);
  const size = props.pageSize || 5;
  const filtered = rows.filter((row: any) => JSON.stringify(row).toLowerCase().includes(query().toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const slice = filtered.slice((page() - 1) * size, page() * size);
  const showSearch = props.searchable ?? rows.length > size;
  const showPager = pages > 1;
  return (
    <div class={kitClass("ura-data-table", props)}>
      <Ura.if cond={showSearch}>
        <Toolbar>
          <FilterBar>
            <SearchInput value={query()} onChange={setQuery} placeholder={props.search || "Filter"} />
          </FilterBar>
        </Toolbar>
      </Ura.if>
      <Table>
        <thead>
          <tr>
            <Ura.loop on={columns}>{(column: any) => <th key={column.key}>{column.label}</th>}</Ura.loop>
          </tr>
        </thead>
        <tbody>
          <Ura.loop on={slice}>
            {(row: any) => (
              <Row key={row.id || JSON.stringify(row)}>
                <Ura.loop on={columns}>{(column: any) => <td key={column.key}>{row[column.key]}</td>}</Ura.loop>
              </Row>
            )}
          </Ura.loop>
        </tbody>
      </Table>
      <Ura.if cond={showPager}>
        <Pagination page={page()} pages={pages} prev={props.prev} next={props.next} onChange={setPage} />
      </Ura.if>
    </div>
  );
}

function Overlay(props: any, children: any, kind: string) {
  const close = () => props.onClose?.();
  return (
    <>
      <Ura.exec
        call={() => {
          const node = document.querySelector(`.ura-${kind}`) as HTMLElement | null;
          const stop = node ? trapFocus(node) : () => {};
          const onKey = (event: KeyboardEvent) => {
            if (event.key === Keys.escape) close();
          };
          document.addEventListener("keydown", onKey);
          return () => {
            stop();
            document.removeEventListener("keydown", onKey);
          };
        }}
      />
      <div class={`ura-${kind}-backdrop`} onclick={close}></div>
      <div class={`ura-${kind}`} role="dialog" aria-modal="true">
        {children}
      </div>
    </>
  );
}

export function Modal(props: any, children: any) {
  return props.open ? Overlay(props, children, "modal") : null;
}

export function Drawer(props: any, children: any) {
  return props.open ? Overlay(props, children, "drawer") : null;
}

export function Navbar(props: any, children: any) {
  return (
    <header class={kitClass("ura-nav", props)}>
      <div class="ura-nav-brand" onclick={props.onBrand}>
        {props.brand || "UraJS"}
      </div>
      <nav class="ura-nav-links">{children}</nav>
    </header>
  );
}

export function Sidebar(props: any, children: any) {
  return (
    <aside class={kitClass("ura-sidebar", props)} data-open={props.open === false ? "false" : "true"}>
      {children}
    </aside>
  );
}

export function ToastViewport(props: any) {
  return (
    <div class="ura-toast-host">
      <Ura.if cond={!!props.message}>
        <div class="ura-toast" role="status" onclick={props.onClose}>
          {props.message}
        </div>
      </Ura.if>
    </div>
  );
}

export function CommandPalette(props: any) {
  const { value: query, set } = useState("");
  const items = (props.items || []).filter((item: any) =>
    String(item.label || item).toLowerCase().includes(query().toLowerCase()),
  );
  return (
    <Modal open={props.open} onClose={props.onClose}>
      <Input value={query()} onChange={set} placeholder={props.placeholder || "Search"} />
      <ul class="ura-command-list">
        <Ura.loop on={items}>
          {(item: any) => (
            <li key={item.id || item.label} onclick={() => props.onPick?.(item)}>
              {item.label || item}
            </li>
          )}
        </Ura.loop>
      </ul>
    </Modal>
  );
}
