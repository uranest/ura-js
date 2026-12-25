<p align="center">
  <img src="./src/assets/logo.png" alt="UraJS" width="120">
</p>

<h1 align="center">UraJS</h1>

<p align="center">
  A small reactive UI framework built from scratch — JSX, a tiny runtime,
  directory-based routing, and real DOM nodes.
</p>

<p align="center">
  <img src="./docs/hero.png" alt="The UraJS demo" width="820">
</p>

---

UraJS is a single-page application framework written from the ground up. It has
its own JSX runtime (no React), a reactive `useState` hook, real DOM rendering,
file-system routing, server-side rendering, live reload in development, and a
static build that deploys behind any web server. Pages and components can be
written in `.tsx`, `.ts`, `.jsx`, or `.js` — the default starter pages are TypeScript.

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Project structure](#project-structure)
- [Imports](#imports)
- [Routing](#routing)
- [Pages and components](#pages-and-components)
- [State](#state)
- [Hooks](#hooks)
- [Navigation](#navigation)
- [Query params and cookies](#query-params-and-cookies)
- [Toaster](#toaster)
- [Forms, context, and stores](#forms-context-and-stores)
- [Testing](#testing)
- [Directives](#directives)
- [Keep-alive](#keep-alive)
- [Data fetching](#data-fetching)
- [CLI](#cli)
- [Configuration](#configuration)
- [Styling](#styling)
- [Build and deploy](#build-and-deploy)
- [License](#license)

## Features

- Own JSX runtime with the `Ura.e` / `Ura.fr` pragma — `Ura.e` returns real DOM nodes.
- Reactive `useState` hook with per-instance re-renders.
- Page logic goes through hooks: `useState`, `useForm`, `useContext`, `useStore`, `useQuery`, and the rest of the hook table.
- Directory-based routing, including dynamic `:param` segments.
- Directives as tags: `ura-if` / `ura-elif` / `ura-else`, `ura-loop`, `exec`.
- Opt-in `keep-alive` so a route keeps its state when you navigate away and back.
- A built-in toaster: `useToast()` shows a short message above the page.
- Server-side rendering: the first HTML already contains the page, then the browser hydrates it.
- A small data layer: `useQuery` / `useMutation` and `api` from `"ura"`.
- Live-reloading dev server and a static build.

## Demo

The starter ships one home page. The stage on that page is the live runtime.

| Page | Story | Shows |
| --- | --- | --- |
| `/home` | Meet UraJS | `useState`, conditions, keyed loops, navigation, reveal-on-scroll via `exec` |

## Quick start

```bash
git clone https://github.com/mohammedhrima/UraJS.git
cd UraJS
npm install
npm start
```

The dev server runs on `http://localhost:17000` with live reload. Edit anything
in `src/` and the browser updates.

```bash
npm run build            # static site in out/ (plus a docker/ setup)
npm run build -- --optimize   # bundle and minify into out/app.js
```

## Imports

`@/` points at `src/`. Use it instead of climbing with `../`:

```tsx
import { useQuery } from "@/services/query.js";
import Navbar from "@/components/Navbar.js";
```

Relative imports still work. Keep the `.js` suffix, same as other UraJS imports.

## Project structure

```
src/
  pages/        directory routes (each folder with a page file is a route)
    home/page.tsx
    home/hooks.ts
  components/   reusable components
  services/     app data hooks and plain data
  ura/          the framework runtime, including api, useForm, and Field
  assets/       static files copied as-is
  index.html    HTML shell (mounts into <div id="root">)
  layout.css    global styles
scripts/        the CLI (dev, build, route, comp, config, reset)
.ura/           config.json + the generated entry (main.js) — kept out of src/
```

You normally only touch `src/pages`, `src/components`, and `src/services`. The
`.ura/` folder holds your `config.json` and an auto-generated `main.js` (the entry
that imports every page) — you never edit `main.js`, and it is git-ignored.

## Routing

Routing is directory based. A folder under `src/pages` that contains a
`page.{tsx,ts,jsx,js}` file becomes a route:

```
src/pages/home/page.tsx         ->  /home
src/pages/posts/:slug/page.tsx  ->  /posts/:slug
```

- A `:param` folder becomes a dynamic segment. Its value arrives as a prop:

  ```tsx
  function Post(props) {
    return <h1>Reading: {props.slug}</h1>;
  }
  export default Post;
  ```

- The folder path is the route. Rename or move the folder to change the URL.
- The `defaultRoute` in `.ura/config.json` is served at `/`.
- Any unmatched URL renders the built-in 404 page. Override it by creating
  `src/pages/404/page.tsx` — that page then handles every unmatched URL.

Generate a route from the CLI instead of creating files by hand:

```bash
npm run route reads/:slug
```

## Pages and components

A component is a function that returns JSX. Children are passed as the second
argument.

```tsx
import Ura from "ura";

function Card(props, children) {
  return (
    <section className="card">
      <h3>{props.title}</h3>
      <div>{children}</div>
    </section>
  );
}

export default Card;
```

A **page** exports the component as its default. Optional metadata is a named
export:

```tsx
function Home() {
  return <h1>Home</h1>;
}

export const title = "UraJS — Home"; // document.title; string or (props) => string
export const keepAlive = true;       // keep this page's state across navigation
export default Home;
```

`title` may be a function for dynamic routes, e.g.
`export const title = (props) => "Post: " + props.slug`. A bare
`export default Home` also works when you do not need metadata.

The JSX pragma is `Ura.e`, so a file that uses JSX needs `Ura` in scope. In
`.tsx`/`.ts` files import it explicitly (`import Ura from "ura"`); in `.jsx`/`.js`
files the build injects it automatically.

Element props mirror the DOM: event handlers are `on<event>` (`onclick`, `oninput`, …), `style`
takes an object (`style={{ color: "red" }}`), and classes use `className`. `onhover` is a
convenience that wires both `mouseover` and `mouseout`.

## State

`useState(initial)` returns an object. Read with `value`, update with `set` —
the component re-renders.

```tsx
import Ura, { useState } from "ura";

function Counter() {
  const { value, set } = useState(0);

  return (
    <button onclick={() => set(value() + 1)}>
      Clicked {value()} times
    </button>
  );
}

export default Counter;
```

Each component instance has its own state, and nested component state survives
parent re-renders.

## Hooks

UraJS keeps page logic in hooks. Put a page hook in `hooks.ts` next to the page.
Call a hook in the component body, in the same order on every render. A hook
returns an object, so the component reads it with `const { ... } = useSomething()`.

| Hook | Gives you |
| --- | --- |
| `useState(initial)` | `{ value, set }` for local state. |
| `useRef(initial)` | `{ ref }` with `ref.current`. |
| `useNavigate()` | `{ navigate }`. |
| `useRefresh()` | `{ refresh }`. |
| `useRoute()` | `{ path }`. |
| `useLocation()` | `{ path, search, href }`. |
| `useRouteParams()` | `{ params }` for `:id` segments. |
| `useIn(path)` | `{ match }`. |
| `useOnNavigate(cb)` | `{ stop }`. |
| `useParams()` / `useSearchParams()` | `{ value, set }` for `?key=`. |
| `useCookie(name)` | `{ value, set, remove }`. |
| `useToast()` | `{ toast }`. |
| `useForm(fields)` | `{ form, values, errors, set, submit, reset }`. Each field has `type`, `value()`, and `set`. |
| `Field` | Binds one form field. Types: text, email, password, number, checkbox, select, date, textarea, file. |
| `api.upload(path, form)` | POST a `FormData` body. The browser sets the multipart boundary. |
| `useContext(ctx)` | `{ value }`. |
| `useStore(store)` | `{ state, set }`, or `{ value }` with a selector. |
| `useQuery` / `useMutation` / `useQueryClient` | Data loading. `data`, `error`, and `loading` are getters. |

```tsx
import Ura, { useState, useToast } from "ura";

function Save() {
  const { value: busy } = useState(false);
  const { toast } = useToast();

  return (
    <button onclick={() => toast(busy() ? "Saving" : "Saved")}>
      Save
    </button>
  );
}
```

## Navigation

```tsx
import { useNavigate } from "ura";

function Menu() {
  const { navigate } = useNavigate();
  return <button onclick={() => navigate("/home")}>Home</button>;
}
```

- `useNavigate()` returns `{ navigate }`. Passing `params` to `navigate(path, params?)`
  appends them as a query string.
- `useIn(path)` returns `{ match }`.
- `useOnNavigate(cb)` runs `cb` on every navigation.
- `useRoute()` returns `{ path }`. `useRouteParams()` returns `{ params }`.
- `useRefresh()` returns `{ refresh }`.

## Query params and cookies

```tsx
import Ura, { useParams } from "ura";

function Search() {
  const { value: params, set: setQuery } = useParams();
  const q = params().q || "";
  return <button onclick={() => setQuery("q", "hello")}>{q}</button>;
}
```

```tsx
import Ura, { useCookie } from "ura";

function Session() {
  const { value: token, set: setToken } = useCookie("token");
  return (
    <button onclick={() => setToken("abc", 7)}>
      {token() || "Sign in"}
    </button>
  );
}
```

## Toaster

```tsx
import Ura, { useToast } from "ura";

function Save() {
  const { toast } = useToast();
  return <button onclick={() => toast("Saved")}>Save</button>;
}
```

`useToast()` returns `{ toast }`. The toast shows one message at the bottom right. A new call replaces the current message. The toast hides after a few seconds, or when it is clicked. Pass an empty string to hide it immediately. The runtime mounts the toast once, so a route change leaves it in place.

The toast uses a React-style `style` object.

## Forms, context, and stores

```tsx
import Ura, { Field, createContext, createStore, useContext, useForm, useStore } from "ura";

const Theme = createContext("light");
const session = createStore({ name: "guest" });

function Account() {
  const { value: theme } = useContext(Theme);
  const { state, set } = useStore(session);
  const { form, submit, errors } = useForm({
    email: { type: "email", value: "", required: true },
  });

  return (
    <Theme value="dark">
      <form onsubmit={submit((values) => set({ name: values.email }))}>
        <Field of={form.email} />
        <span>{errors().email || state().name || theme}</span>
        <button type="submit">Save</button>
      </form>
    </Theme>
  );
}
```

Use a store for app-wide state. Use context only for a value that belongs to one subtree. `useStore(store, select)` returns `{ value }`.

Derived values are normal expressions. After-DOM work belongs in `<exec>`, not in an effect hook.

## Testing

```bash
npm test       # headless clicks in linkedom
npm run test:ui
```

Put tests in `tests/`. A page test receives a small driver:

```ts
export default async function test(page) {
  await page.open("/home");
  await page.click(".live-count .btn:not(.ghost)");
  await page.see("4");
}
```

`page` can `open`, `click`, `fill`, `text`, and `see`. `npm test` runs those clicks in linkedom, with no browser window. `npm run test:ui` opens one Chrome window and drives the same tests through the DevTools protocol. Files named `*.runtime.test.ts` always run headlessly.

## Directives

**Conditionals** — `ura-if`, optional `ura-elif`, optional `ura-else`:

```tsx
<ura-if cond={score() >= 90}>Excellent</ura-if>
<ura-elif cond={score() >= 50}>Passing</ura-elif>
<ura-else>Needs work</ura-else>
```

**Loops** — `ura-loop` takes an array on `on` and a render function as its child:

```tsx
<ura-loop on={items()}>
  {(item, index) => <li key={item.id}>{item.label}</li>}
</ura-loop>
```

**Side effects** — `exec` runs a function after the surrounding markup is in the DOM. If that function returns another function, Ura calls it before the next run and when the component leaves:

```tsx
<exec call={() => {
  document.title = "UraJS";
  const id = setInterval(() => {}, 1000);
  return () => clearInterval(id);
}} />
```

**Fragments** group siblings without a wrapper element:

```tsx
<>
  <span>one</span>
  <span>two</span>
</>
```

## Keep-alive

By default a route is rebuilt each time you navigate to it, so its state resets.
Export `keepAlive = true` from the page to cache the instance (state, DOM, and
scroll) and resume it when you return:

```tsx
function Editor() {
  /* ... */
}

export const keepAlive = true;
export default Editor;
```

Keep-alive is opt-in per page, and the cache is LRU-bounded. Dynamic routes are
cached per full path, so `/posts/a` and `/posts/b` keep their own state
independently.

## Data fetching

A minimal data layer lives in the runtime. `api` and the query hooks are exported from `"ura"`. `src/services/query` re-exports the query hooks.

```tsx
import Ura, { api, useQuery, useMutation } from "ura";

function Users() {
  const { data, loading, error, refetch } = useQuery("users", () =>
    api.get("/api/users"),
  );

  const create = useMutation((user) => api.post("/api/users", user));

  return (
    <div>
      <ura-if cond={loading()}>Loading...</ura-if>
      <button onclick={() => create.mutate({ name: "Sam" })}>Add</button>
      <button onclick={refetch}>Reload</button>
    </div>
  );
}
```

- `useQuery(key, fetcher)` returns `{ data, error, loading, refetch }`. Read `data()`, `error()`, and `loading()`. The result is cached by key.
- `useMutation(fn)` returns `{ data, error, loading, mutate }`, with the same getters.
- `api` is the runtime `fetch` helper: `get`, `post`, `put`, `patch`, `del`. Failed responses throw `ApiErr`.
- `setApi({ base, credentials })` sets the API root. The base may be a string or a function.

## CLI

| Command | Description |
| --- | --- |
| `npm start` | Dev server with live reload on the configured port. |
| `npm run build` | Static build into `out/` plus a `docker/` setup. |
| `npm run build -- --optimize` | Bundle and minify the client into `out/app.js`. |
| `npm run route <path>` | Scaffold a page route (supports nesting and `:param`). |
| `npm run comp <Name>` | Scaffold a component (`route/Name` for a page-local one). |
| `npm run config` | Interactive project configuration. |
| `npm run reset` | Reset generated state. |
| `npm run clear` | Remove the `out/` directory. |
| `npm run typecheck` | Type-check the CLI scripts. |
| `npm test` | Run UI click tests headlessly. |
| `npm run test:ui` | Run the same click tests in one Chrome window. |

## Configuration

`.ura/config.json`:

| Key | Values | Meaning |
| --- | --- | --- |
| `typescript` | `enable` / `disable` | Scaffold new files as `.tsx`/`.ts` or `.jsx`/`.js`. |
| `dirRouting` | `enable` / `disable` | Generate routes from the `src/pages` tree. |
| `defaultRoute` | route name | The page served at `/`. |
| `styling` | `CSS` / `SCSS` / `Tailwind CSS` | Styling pipeline. |
| `port` | number | Dev server port. |

Run `npm run config` to set these through prompts.

## Styling

Plain CSS works out of the box (`src/layout.css` plus any `.css` colocated with a
page or component). SCSS is compiled when `styling` is `SCSS`, and Tailwind is
wired up when `styling` is `Tailwind CSS`.

## Build and deploy

`npm run build` writes a static site to `out/`: transpiled ES modules, an
import map that resolves `ura`, your assets, and prerendered HTML for each
static route. With `--optimize`, the client is bundled and minified into
`out/app.js` and the import map is dropped.

The build also generates a `docker/` folder with a `Dockerfile`, `nginx.conf`,
`docker-compose.yml`, and `Makefile` that serve `out/` as static files:

```bash
cd docker
make        # docker compose up --build -d
```

Because the output is static, you can also host `out/` on any static host or CDN.

## License

MIT — see `LICENSE`. Built by Mohammed Hrima.

## Ura

- Compiler: [uranest/ura](https://github.com/uranest/ura)
- Site: [uranest.github.io/website](https://uranest.github.io/website)
- Repos: [github.com/uranest](https://github.com/uranest)
