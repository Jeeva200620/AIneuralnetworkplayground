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
  function preset(kind: string) {
    clear();
    reset();
    // Reproducible jitter keeps the same examples across runs.
    let seed = 387;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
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
    reset,
    clear,
    preset,
    train: (rate: number, n: number) => api.nv_train(ptr, size, rate, n),
    predict: (x: number, y: number) => api.nv_predict(ptr, size, x, y),
  };
}
export type Engine = Awaited<ReturnType<typeof load>>;
