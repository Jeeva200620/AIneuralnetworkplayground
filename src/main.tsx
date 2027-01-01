import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Undo2,
  Trash2,
  Network as Links,
  ChartSpline,
  ScatterChart,
  CircleHelp,
  X,
  Orbit,
  MousePointer2,
  SlidersHorizontal,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import { load, type Engine } from "./engine";
import { Field, Network, Chart } from "./visuals";

function App({ engine: e }: { engine: Engine }) {
  const s = e.state;
  const [running, run] = useState(false),
    [rate, setRate] = useState(0.05),
    [red, select] = useState(1);
  const [dataset, setData] = useState("XOR"),
    [rev, update] = useState(0);
  const help = useRef<HTMLDialogElement>(null),
    history = useRef([s[19]]);
  const count = s[18],
    epoch = s[17];
  function refresh(restart = false) {
    if (restart) history.current = [];
    if (s[18]) history.current.push(s[19]);
    if (history.current.length > 400) history.current.shift();
    update((v) => v + 1);
  }
  function train(n: number) {
    e.train(rate, n);
    refresh();
  }
  useEffect(() => {
    if (!running) return;
    let frame = 0,
      last = 0;
    const tick = (now: number) => {
      if (now - last >= 32) {
        train(4);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, rate]);
  function preset(name: string) {
    run(false);
    e.preset(name);
    setData(name);
    refresh(true);
  }
  function add(x: number, y: number, invert = false) {
    if (s[18] === 200) return;
    e.add(x, y, invert ? 1 - red : red);
    setData("Custom");
    refresh(true);
  }
  function undo() {
    if (!e.undo()) return;
    setData("Custom");
    refresh(true);
  }
  return (
    <>
      <header>
        <div className="wrap head">
          <div className="brand">
            <Orbit size={30} strokeWidth={2.3} />
            NeuroViz
          </div>
          <span className="subtitle">Neural network playground</span>
          <div className="spacer" />
          <span className="engine">
            <i />
            Blood · WebAssembly
          </span>
          <button className="help" onClick={() => help.current?.showModal()}>
            <CircleHelp />
            Guide
          </button>
        </div>
      </header>
      <main className="wrap">
        <section className="toolbar">
          <div className="actions">
            <button
              className="primary"
              disabled={!count}
              onClick={() => run(!running)}
            >
              {running ? (
                <Pause fill="currentColor" />
              ) : (
                <Play fill="currentColor" />
              )}
              {running ? "Pause" : "Train"}
            </button>
            <button
              disabled={!count}
              onClick={() => {
                run(false);
                train(1);
              }}
            >
              <StepForward />
              Step
            </button>
            <button
              onClick={() => {
                run(false);
                e.reset();
                refresh(true);
              }}
            >
              <RotateCcw />
              Reset
            </button>
          </div>
          <label className="slider">
            <SlidersHorizontal />
            Learning rate
            <input
              type="range"
              min=".001"
              max=".1"
              step=".001"
              value={rate}
              style={{
                background: `linear-gradient(90deg,#ab9aff ${((rate - 0.001) / 0.099) * 100}%,#3b4056 0)`,
              }}
              onChange={(ev) => setRate(+ev.target.value)}
            />
            <output>{rate.toFixed(3)}</output>
          </label>
          <span className={"status " + (running ? "on" : "")}>
            <i />
            {running ? "Training" : epoch ? "Paused" : "Ready"}
          </span>
        </section>
        <div className="layout">
          <section className="panel data">
            <div className="title">
              <h2>
                <ScatterChart />
                Decision boundary
              </h2>
              <span className="count">{count} / 200 points</span>
            </div>
            <div className="tools">
              <span>Dataset</span>
              <div className="switch">
                {["Linear", "XOR", "Circle"].map((name) => (
                  <button
                    key={name}
                    aria-pressed={dataset === name}
                    onClick={() => preset(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="spacer" />
              <span>Brush</span>
              <div className="switch">
                {["Red", "Blue"].map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={red === 1 - i}
                    onClick={() => select(1 - i)}
                  >
                    <b className={name} />
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div className="plot">
              <Field engine={e} rev={rev} onAdd={add} />
            </div>
            <div className="foot">
              <span>
                <MousePointer2 />
                {count === 200
                  ? "200-point limit reached"
                  : "Click to add · Right-click opposite"}
              </span>
              <div className="foot-actions">
                <button disabled={!count} onClick={undo}>
                  <Undo2 />
                  Undo
                </button>
                <button
                  disabled={!count}
                  onClick={() => {
                    run(false);
                    e.clear();
                    setData("Custom");
                    refresh(true);
                  }}
                >
                  <Trash2 />
                  Clear Canvas
                </button>
              </div>
            </div>
          </section>
          <section className="panel topology">
            <div className="title">
              <h2>
                <Links />
                Neural network
              </h2>
              <span className="shape">2 → 4 → 1</span>
            </div>
            <Network s={s} running={running} />
            <div className="legend">
              <span>Positive weight</span>
              <span>Negative weight</span>
            </div>
          </section>
          <section className="panel stats">
            <div className="title">
              <h2>
                <ChartSpline />
                Training metrics
              </h2>
            </div>
            <div className="numbers">
              {[
                ["Epoch", String(epoch)],
                ["Loss", count ? s[19].toFixed(4) : "—"],
                ["Accuracy", count ? (100 * s[20]).toFixed(1) + "%" : "—"],
              ].map(([k, v]) => (
                <div key={k}>
                  {k}
                  <strong data-metric={k}>{v}</strong>
                </div>
              ))}
            </div>
            <div className="caption">Loss history</div>
            <div className="graph">
              <Chart values={history.current} />
              {history.current.length < 2 && (
                <small>
                  {count ? "Train or step to plot loss" : "Add points to begin"}
                </small>
              )}
            </div>
          </section>
        </div>
      </main>
      <dialog ref={help}>
        <div className="title">
          <h2>Playground guide</h2>
          <button aria-label="Close" onClick={() => help.current?.close()}>
            <X />
          </button>
        </div>
        <p>
          Choose Linear for two separated groups, XOR for alternating corners, or
          Circle for an inner ring inside an outer ring. A preset replaces your
          points and resets training.
        </p>
        <p>
          Choose a red circle or blue square and click the plot (or right-click
          to place the opposite class). Hover over the plot to inspect the
          coordinates and predicted probability. Adding or undoing points starts
          a new loss trace and keeps the learned weights.
        </p>
        <p>
          Train updates the network continuously. Pause to inspect it, or Step
          through one epoch using all points. Learning rate sets the size of
          each update.
        </p>
        <p>
          Thicker lines represent stronger weights. The four hidden neurons use
          tanh. The output uses a sigmoid to estimate the probability of red.
          Accuracy measures correct predictions on these points.
        </p>
        <p>
          Reset restores the starting weights. Clear Canvas removes the points
          and keeps the model.
        </p>
      </dialog>
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
load()
  .then((engine) => root.render(<App engine={engine} />))
  .catch((err) =>
    root.render(
      <p>
        Blood engine failed to load. Run npm run engine and reload.{" "}
        {String(err)}
      </p>,
    ),
  );
