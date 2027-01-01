import { useLayoutEffect, useRef, useState } from "react";
import type { Engine } from "./engine";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function Field({
  engine,
  rev,
  onAdd,
}: {
  engine: Engine;
  rev: number;
  onAdd: (x: number, y: number, invert?: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext("2d")!;
    const heat = document.createElement("canvas"),
      n = 96;
    heat.width = heat.height = n;
    const scores = new Float64Array(n * n);
    const small = heat.getContext("2d")!,
      pixels = small.createImageData(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const p = engine.predict(x / (n - 1), 1 - y / (n - 1));
        const t = Math.min(1, Math.abs(p - 0.5) * 3.2);
        const color = p > 0.5 ? [162, 53, 81] : [41, 94, 181];
        scores[y * n + x] = p - 0.5;
        for (let j = 0; j < 3; j++)
          pixels.data[(y * n + x) * 4 + j] =
            [34, 34, 58][j] * (1 - t) + color[j] * t;
        pixels.data[(y * n + x) * 4 + 3] = 255;
      }
    small.putImageData(pixels, 0, 0);
    function draw() {
      const w = el.clientWidth,
        h = el.clientHeight,
        d = Math.min(window.devicePixelRatio, 2);
      el.width = w * d;
      el.height = h * d;
      ctx.scale(d, d);
      ctx.drawImage(heat, 0, 0, w, h);
      ctx.strokeStyle = "#e1eaff22";
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        ctx.beginPath();
        ctx.moveTo((i * w) / 10, 0);
        ctx.lineTo((i * w) / 10, h);
        ctx.moveTo(0, (h * i) / 10);
        ctx.lineTo(w, (h * i) / 10);
        ctx.stroke();
      }
      // Interpolate the 50% contour between adjacent Blood predictions.
      ctx.beginPath();
      for (let y = 0; y < n - 1; y++)
        for (let x = 0; x < n - 1; x++) {
          const k = y * n + x,
            a = scores[k],
            b = scores[k + 1],
            c = scores[k + n + 1],
            f = scores[k + n];
          if (a >= 0 === b >= 0 && a >= 0 === c >= 0 && a >= 0 === f >= 0)
            continue;
          let pen = false;
          function cross(u: number, v: number) {
            const px = ((x + u) * w) / (n - 1),
              py = ((y + v) * h) / (n - 1);
            if (pen) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
            pen = !pen;
          }
          if (a >= 0 !== b >= 0) cross(a / (a - b), 0);
          if (b >= 0 !== c >= 0) cross(1, b / (b - c));
          if (f >= 0 !== c >= 0) cross(f / (f - c), 1);
          if (a >= 0 !== f >= 0) cross(0, a / (a - f));
        }
      ctx.strokeStyle = "#e0d9ff99";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.stroke();
      const s = engine.state;
      for (let i = 0; i < s[18]; i++) {
        const k = 21 + i * 3,
          x = s[k] * w,
          y = (1 - s[k + 1]) * h,
          red = s[k + 2];
        ctx.fillStyle = red ? "#ff627a" : "#559dff";
        ctx.strokeStyle = red ? "#ffe0e4" : "#d5ecff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (red) ctx.arc(x, y, 5.6, 0, Math.PI * 2);
        else ctx.roundRect(x - 5, y - 5, 10, 10, 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, [engine, rev]);
  function pointFromEvent(event: React.MouseEvent<HTMLCanvasElement>) {
    const r = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp01((event.clientX - r.left) / r.width),
      y: clamp01(1 - (event.clientY - r.top) / r.height),
    };
  }
  const prob = hover ? engine.predict(hover.x, hover.y) : null;
  return (
    <>
      <canvas
        ref={canvas}
        aria-label="Decision boundary. Click to place a point"
        onClick={(event) => {
          const { x, y } = pointFromEvent(event);
          onAdd(x, y, false);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          const { x, y } = pointFromEvent(event);
          onAdd(x, y, true);
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "touch") return;
          setHover(pointFromEvent(event));
        }}
        onPointerLeave={() => setHover(null)}
      />
      {hover && prob !== null && (
        <div className="probe" aria-live="off">
          <span>
            ({hover.x.toFixed(2)}, {hover.y.toFixed(2)})
          </span>
          <strong className={prob >= 0.5 ? "red" : "blue"}>
            P(Red) {(prob * 100).toFixed(1)}%
          </strong>
        </div>
      )}
    </>
  );
}

export function Network({ s, running }: { s: Float64Array; running: boolean }) {
  const edges: React.ReactNode[] = [],
    nodes: React.ReactNode[] = [];
  const node = (x: number, y: number, name: string, color: string) =>
    nodes.push(
      <g key={name} transform={`translate(${x} ${y})`}>
        <circle r="22" fill={color} opacity=".09" />
        <circle r="17" stroke={color} strokeWidth="1.6" fill="#191e32" />
        <text y="5" textAnchor="middle" fill={color} fontSize="14">
          {name}
        </text>
      </g>,
    );
  function edge(x: number, y: number, X: number, Y: number, w: number) {
    const color = w > 0 ? "#aa99ff" : "#ff986f";
    const d = `M${x} ${y} C${(x + X) / 2} ${y},${(x + X) / 2} ${Y},${X} ${Y}`;
    edges.push(
      <g key={edges.length}>
        <title>Weight {w.toFixed(4)}</title>
        <path
          d={d}
          stroke={color}
          strokeWidth={Math.min(5, 0.65 + Math.abs(w) * 1.35)}
          opacity=".75"
        />
        {running && (
          <path
            d={d}
            className="pulse"
            stroke={color}
            strokeWidth="3"
            strokeDasharray="5 55"
          />
        )}
      </g>,
    );
  }
  node(54, 88, "x₁", "#72beff");
  node(54, 162, "x₂", "#72beff");
  for (let i = 0; i < 4; i++) {
    const y = 44 + 54 * i;
    edge(54, 88, 235, y, s[4 * i]);
    edge(54, 162, 235, y, s[4 * i + 1]);
    edge(235, y, 416, 125, s[4 * i + 3]);
    node(235, y, "h" + "₁₂₃₄"[i], "#c1afff");
  }
  node(416, 125, "ŷ", "#79e3c6");
  return (
    <svg
      className="net"
      viewBox="0 0 470 230"
      fill="none"
      aria-label="Two inputs, four hidden neurons and one output"
    >
      {["Input", "Hidden · tanh", "Output"].map((l, i) => (
        <text
          key={l}
          x={54 + 181 * i}
          y={14}
          fontSize="13"
          fill="#afb5cd"
          textAnchor="middle"
        >
          {l}
        </text>
      ))}
      {edges}
      {nodes}
    </svg>
  );
}

export function Chart({ values }: { values: number[] }) {
  const max = Math.max(0.01, ...values);
  const pts = values.map((v, i) => [
    values.length === 1 ? 0 : (500 * i) / (values.length - 1),
    5 + 61 * (1 - v / max),
  ]);
  const path = "M" + pts.map((p) => p.join(",")).join(" L");
  return (
    <svg
      className="chart"
      viewBox="0 0 500 74"
      preserveAspectRatio="none"
      aria-label="Loss over training"
    >
      <defs>
        <linearGradient id="fade" x2="0" y2="1">
          <stop stopColor="#a998ff" stopOpacity=".32" />
          <stop offset="1" stopColor="#a998ff" stopOpacity=".01" />
        </linearGradient>
      </defs>
      {[6, 37, 68].map((y) => (
        <path
          key={y}
          stroke="#323649"
          strokeDasharray="4 4"
          d={`M0 ${y} H500`}
        />
      ))}
      {pts.length > 1 && (
        <>
          <path d={path + " L500 74 H0 Z"} fill="url(#fade)" />
          <path
            d={path}
            stroke="#ae9aff"
            strokeWidth="2.3"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
      {pts.length === 1 && <circle cx="4" cy="6" r="4" fill="#ae9aff" />}
    </svg>
  );
}
