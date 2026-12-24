import Ura, { useState } from "ura";
import Navbar from "@/components/Navbar.js";
import CodeBlock from "@/components/CodeBlock.js";
import { initHomeMotion } from "@/services/motion.js";

const GITHUB = "https://github.com/mohammedhrima/UraJS";

const startCode = `npm install
npm start            # dev server, live reload
npm run route notes  # scaffold a page
npm run build        # static build`;

const marquee = [
  "Real DOM",
  "State",
  "Keep-alive",
  "SSR",
  "Routing",
  "Hydration",
  "SVG",
  "Cookies",
];

const wheel = ["State", "Frame", "Morph", "Paint"];

const trust = [
  ["Real DOM", "Nodes mount and leave. Nothing hides in a virtual tree."],
  ["SSR HTML", "The first paint is markup, then the client takes over."],
  ["Keep-alive", "Leave a page and come back to the same live state."],
  ["Hydration", "SSR nodes stay put while listeners attach in place."],
];

function Home() {
  const { value: count, set: setCount } = useState(3);
  const { value: bright, set: setBright } = useState(true);
  const { value: items, set: setItems } = useState(["Reactivity", "Routing", "Keep-alive"]);
  const shuffle = () => setItems([...items()].sort(() => Math.random() - 0.5));

  return (
    <div className="page cine">
      <exec call={initHomeMotion} />
      <Navbar />
      <main>
        <section className="cine-hero">
          <div className="cine-dots"></div>
          <span className="cine-pill reveal">The real DOM era is here</span>
          <h1 className="cine-title reveal d1">
            <span className="cine-accent">Real DOM</span>
            <span>That Updates Only</span>
            <span>What Changed</span>
          </h1>
          <div className="cine-cta reveal d2">
            <button
              className="btn lg"
              onclick={() =>
                document.querySelector(".cine-stage")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              See it live
            </button>
            <a className="btn lg ghost" href={GITHUB} target="_blank">
              GitHub
            </a>
          </div>

          <div className="cine-stage reveal d3 glow-card">
            <div className="stage-bar">
              <span className="live-dot"></span>
              Live runtime
              <span className="stage-tabs">
                <span>State</span>
                <span>Branches</span>
                <span>Lists</span>
              </span>
            </div>
            <div className="stage-body">
              <div className="stage-copy">
                <p className="stage-kicker">Functions, JSX, real nodes</p>
                <h2>A setter re-runs one component. The page moves with it.</h2>
              </div>
              <div className="stage-play">
                <div className="live-count">
                  <button className="btn ghost" onclick={() => setCount(count() - 1)}>
                    −
                  </button>
                  <span key={count()} className="big pop grad">
                    {count()}
                  </span>
                  <button className="btn" onclick={() => setCount(count() + 1)}>
                    +
                  </button>
                </div>
                <button
                  className={bright() ? "switch on" : "switch"}
                  onclick={() => setBright(!bright())}
                >
                  <span className="switch-thumb"></span>
                  <span className="switch-label">
                    {bright() ? "Lights on" : "Lights off"}
                  </span>
                </button>
                <div className={bright() ? "banner lit" : "banner dim"}>
                  <ura-if cond={bright()}>The room is bright.</ura-if>
                  <ura-else>Lights are off.</ura-else>
                </div>
                <ul className="chip-row">
                  <ura-loop on={items()}>
                    {(item) => (
                      <li key={item} className="chip">
                        {item}
                      </li>
                    )}
                  </ura-loop>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="cine-marquee" aria-hidden="true">
          <div className="marquee-track">
            <ura-loop on={[...marquee, ...marquee]}>
              {(item, i) => (
                <span key={i} className="marquee-item">
                  {item}
                </span>
              )}
            </ura-loop>
          </div>
        </section>

        <section className="cine-manifest">
          <p className="manifest-line">Frameworks sold you a virtual tree</p>
          <p className="manifest-line cine-accent">and called it speed.</p>
          <p className="manifest-line">A setter should move the page.</p>
        </section>

        <section className="cine-proof">
          <h2 className="cine-heading reveal">
            The UI runtime that updates one frame, with real nodes.
          </h2>
          <div className="proof-grid">
            <article className="proof-card proof-main glow-card reveal">
              <div className="dot-matrix" aria-hidden="true">
                <ura-loop on={Array.from({ length: 96 }, (_, i) => i)}>
                  {(i) => (
                    <span
                      key={i}
                      className={i % 7 === count() % 7 ? "dot on" : "dot"}
                    ></span>
                  )}
                </ura-loop>
              </div>
              <div className="proof-stat">
                <span key={count()} className="proof-num pop">
                  {count()}
                </span>
                <span>live updates</span>
              </div>
              <h3>State that re-runs one frame</h3>
              <p>
                Call the setter and only this component runs again. The rest of
                the page stays where it is.
              </p>
              <div className="live-count">
                <button className="btn ghost" onclick={() => setCount(count() - 1)}>
                  −
                </button>
                <button className="btn" onclick={() => setCount(count() + 1)}>
                  +
                </button>
              </div>
            </article>

            <article className="proof-card glow-card reveal">
              <h3>Markup that mounts</h3>
              <p>ura-if and ura-else add and remove real nodes.</p>
              <button
                className={bright() ? "switch on" : "switch"}
                onclick={() => setBright(!bright())}
              >
                <span className="switch-thumb"></span>
                <span className="switch-label">Flip the switch</span>
              </button>
              <div className={bright() ? "banner lit" : "banner dim"}>
                <ura-if cond={bright()}>The room is bright.</ura-if>
                <ura-else>Lights are off.</ura-else>
              </div>
            </article>

            <article className="proof-card glow-card reveal">
              <h3>Lists that keep their place</h3>
              <p>Keys match items across a shuffle, so each row keeps its node.</p>
              <button className="btn" onclick={shuffle}>
                Shuffle
              </button>
              <ul className="list">
                <ura-loop on={items()}>
                  {(item) => (
                    <li key={item} className="list-item slide">
                      <span className="grow">{item}</span>
                    </li>
                  )}
                </ura-loop>
              </ul>
            </article>
          </div>
        </section>

        <section className="cine-wheel reveal">
          <div className="wheel">
            <div className="wheel-ring"></div>
            <ura-loop on={wheel}>
              {(step, i) => (
                <span key={step} className={"wheel-node n" + i}>
                  {step}
                </span>
              )}
            </ura-loop>
            <div className="wheel-core">
              <span>One setter</span>
              <strong>One frame</strong>
            </div>
          </div>
          <div className="wheel-copy">
            <h2 className="cine-heading">State turns. The page follows.</h2>
            <p>
              A write lands in State, the frame re-runs, morph updates the live
              nodes, and paint is already on screen.
            </p>
          </div>
        </section>

        <section className="cine-trust">
          <h2 className="cine-heading reveal">Runtime guarantees</h2>
          <div className="trust-grid">
            <ura-loop on={trust}>
              {(item) => (
                <article key={item[0]} className="trust-card glow-card reveal">
                  <h3>{item[0]}</h3>
                  <p>{item[1]}</p>
                </article>
              )}
            </ura-loop>
          </div>
        </section>

        <section className="cine-close">
          <div className="close-glow"></div>
          <h2 className="reveal">The last UI runtime you will need to explain</h2>
          <p className="reveal d1">
            Start the app, change state, and watch the real DOM move.
          </p>
          <div className="cine-cta reveal d2">
            <button
              className="btn lg"
              onclick={() =>
                document.querySelector(".cine-stage")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              See it live
            </button>
            <a className="btn lg ghost" href={GITHUB} target="_blank">
              GitHub
            </a>
          </div>
          <div className="close-code reveal d3">
            <CodeBlock label="terminal" code={startCode} />
          </div>
        </section>

        <footer className="cine-footer">
          <div className="footer-mark">UraJS</div>
          <p>
            Built by Mohammed Hrima ·{" "}
            <a href={GITHUB} target="_blank">
              github.com/mohammedhrima/UraJS
            </a>
          </p>
        </footer>
      </main>
    </div>
  );
}

export const title = "UraJS";
export default Home;
