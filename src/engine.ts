type API = {
  memory: WebAssembly.Memory;
  __wasm_call_ctors(): void;
  blood_alloc(bytes: number, alignment: number): number;
} & Record<
  "nv_reset" | "nv_clear" | "nv_train" | "nv_add" | "nv_predict",
  (...args: number[]) => number
>;

export async function load() {
  const { instance } = await WebAssembly.instantiateStreaming(
    fetch("/neuro.wasm"),
  );
  const api = instance.exports as unknown as API;
  api.__wasm_call_ctors();
  const size = 621,
    ptr = api.blood_alloc(size * 8, 16);
  if (!ptr) throw Error("Could not reserve network memory");
  const state = new Float64Array(api.memory.buffer, ptr, size);
  state.fill(0);
  const add = (x: number, y: number, c: number) =>
    api.nv_add(ptr, size, x, y, c);
  const reset = () => api.nv_reset(ptr, size);
  const clear = () => api.nv_clear(ptr, size);
  function undo() {
    const count = state[18];
    if (count <= 0) return false;
    const kept = state.slice(21, 21 + (count - 1) * 3);
    clear();
    for (let i = 0; i < kept.length; i += 3) {
      add(kept[i], kept[i + 1], kept[i + 2]);
    }
    return true;
  }
  function preset(kind: string) {
    clear();
    reset();
    // Reproducible jitter keeps the same examples across runs.
    let seed = 387;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    if (kind === "Circle") {
      for (let i = 0; i < 80; i++) {
        const inner = i % 2 === 1;
        const angle = rand() * Math.PI * 2;
        const radius = inner ? 0.03 + rand() * 0.17 : 0.31 + rand() * 0.14;
        const x = 0.5 + Math.cos(angle) * radius;
        const y = 0.5 + Math.sin(angle) * radius;
        add(x, y, inner ? 1 : 0);
      }
      return;
    }
    for (let i = 0; i < 80; i++) {
      const right = i % 2,
        top = Math.floor(i / 2) % 2;
      const x = 0.25 + right * 0.5 + (rand() + rand() - 1) * 0.21;
      const y =
        kind === "XOR"
          ? 0.25 + top * 0.5 + (rand() + rand() - 1) * 0.21
          : 0.08 + rand() * 0.84;
      add(x, y, kind === "XOR" ? Number(right === top) : right);
    }
  }
  preset("XOR");
  return {
    state,
    add,
    undo,
    reset,
    clear,
    preset,
    train: (rate: number, n: number) => api.nv_train(ptr, size, rate, n),
    predict: (x: number, y: number) => api.nv_predict(ptr, size, x, y),
  };
}
export type Engine = Awaited<ReturnType<typeof load>>;
