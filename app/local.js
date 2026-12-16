let engine, job;
export const ready = () => !!engine;
export async function enable(notify) {
  if (!navigator.gpu || !(await navigator.gpu.requestAdapter()))
    throw Error(
      "Este navegador não disponibilizou WebGPU. A consulta documental continua disponível.",
    );
  if (engine) return;
  if (!job) {
    const path = "/engine.mjs";
    const { CreateMLCEngine } = await import(/* @vite-ignore */ path);
    job = CreateMLCEngine(
      "Qwen3-1.7B-q4f32_1-MLC",
      {
        initProgressCallback: (p) => notify(Math.round(100 * p.progress) + "%"),
      },
      { context_window_size: 4096 },
    );
  }
  try {
    engine = await job;
  } finally {
    job = null;
  }
}
export async function generate(instruction, input, tokens = 300) {
  const result = await engine.chat.completions.create({
    messages: [
      { role: "system", content: instruction },
      { role: "user", content: input },
    ],
    extra_body: { enable_thinking: false },
    temperature: 0.1,
    max_tokens: tokens,
  });
  const answer = result.choices[0].message.content
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();
  if (
    !answer ||
    answer.includes("<think>") ||
    result.choices[0].finish_reason === "length"
  )
    throw Error("Resposta incompleta");
  return answer;
}
