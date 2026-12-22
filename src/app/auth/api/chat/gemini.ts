import {
  GoogleGenerativeAI,
  GoogleGenerativeAIAbortError,
  GoogleGenerativeAIFetchError,
  GoogleGenerativeAIResponseError,
  type Content,
  type GenerateContentStreamResult,
} from '@google/generative-ai';

// Model selection for the AI tutor.
//
// GEMINI_MODEL wins when set. Otherwise we try stable Flash models, then the
// `gemini-flash-latest` alias. If every name is unknown to the API (models get
// retired), we ask ListModels once for the newest text Flash model. The model
// that answered last is remembered for the lifetime of the server instance, so
// the fallback cost is paid at most once.
const DEFAULT_MODELS = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.6-flash'];
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DISCOVERY_TTL_MS = 60 * 60 * 1000;
// How long a model gets to start answering before we try the next one. When
// Gemini is overloaded a request can otherwise hang with no reply at all.
const ATTEMPT_TIMEOUT_MS = 20_000;

let workingModel: string | null = null;
let discovery: { model: string | null; at: number } | null = null;

export class TutorError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'TutorError';
  }
}

/** A model that didn't start answering within ATTEMPT_TIMEOUT_MS. */
class AttemptTimeoutError extends Error {
  constructor() {
    super(`no response within ${ATTEMPT_TIMEOUT_MS / 1000}s`);
    this.name = 'AttemptTimeoutError';
  }
}

const bare = (name: string) => name.trim().replace(/^models\//, '');

function candidateModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  const names = [configured, workingModel, ...DEFAULT_MODELS].filter((n): n is string => Boolean(n)).map(bare);
  return [...new Set(names)];
}

function statusOf(err: unknown): number | undefined {
  return err instanceof GoogleGenerativeAIFetchError ? err.status : undefined;
}

/** Errors worth retrying with a different model name. */
function shouldTryAnotherModel(err: unknown): boolean {
  if (err instanceof AttemptTimeoutError) return true;
  const status = statusOf(err);
  if (status === 404 || status === 429 || status === 500 || status === 503) return true;
  if (status === 400 && err instanceof Error) {
    return /not (found|supported)|unsupported|is not available/i.test(err.message);
  }
  return false;
}

export function isAbortError(err: unknown): boolean {
  return err instanceof GoogleGenerativeAIAbortError || (err instanceof Error && err.name === 'AbortError');
}

function toTutorError(err: unknown): TutorError {
  if (err instanceof TutorError) return err;
  if (err instanceof AttemptTimeoutError) {
    return new TutorError('The AI tutor is temporarily unavailable. Please try again shortly.', 503);
  }
  const status = statusOf(err);
  if (status === 429) {
    return new TutorError('The tutor is getting a lot of questions right now. Please try again in a minute.', 429);
  }
  if (status === 500 || status === 503) {
    return new TutorError('The AI tutor is temporarily unavailable. Please try again shortly.', 503);
  }
  return new TutorError('The AI tutor is unavailable right now. Please try again later.', 502);
}

function logFailure(model: string, err: unknown) {
  const status = statusOf(err);
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[tutor] model "${model}" failed${status ? ` (${status})` : ''}: ${message.slice(0, 300)}`);
}

/** Newest stable text Flash model the API key can use, via ListModels. */
async function discoverModel(apiKey: string): Promise<string | null> {
  if (discovery && Date.now() - discovery.at < DISCOVERY_TTL_MS) return discovery.model;
  let model: string | null = null;
  try {
    const res = await fetch(`${API_BASE}/models?pageSize=200`, {
      headers: { 'x-goog-api-key': apiKey },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        models?: { name?: string; supportedGenerationMethods?: string[] }[];
      };
      const excluded = /(preview|exp|tts|image|audio|live|embedding|vision|thinking|robotics|computer|lite)/i;
      const version = (n: string) => Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
      const textModels = (data.models ?? [])
        .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => bare(m.name as string))
        .filter((n) => n.startsWith('gemini-') && !excluded.test(n));
      const flash = textModels.filter((n) => n.includes('flash')).sort((a, b) => version(b) - version(a));
      model = flash[0] ?? textModels.sort((a, b) => version(b) - version(a))[0] ?? null;
    } else {
      console.error(`[tutor] ListModels failed (${res.status})`);
    }
  } catch (err) {
    console.error('[tutor] ListModels failed:', err instanceof Error ? err.message : err);
  }
  discovery = { model, at: Date.now() };
  return model;
}

/**
 * Starts a streaming answer. Resolves once Gemini has accepted the request,
 * so model/key/quota problems surface here as a TutorError (with an HTTP
 * status for the route) rather than halfway through the stream.
 */
export async function startTutorStream({
  contents,
  systemInstruction,
  signal,
}: {
  contents: Content[];
  systemInstruction: string;
  signal?: AbortSignal;
}): Promise<{ model: string; result: GenerateContentStreamResult }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[tutor] GEMINI_API_KEY is not set');
    throw new TutorError('The AI tutor is not configured yet.', 503);
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const tried = new Set<string>();
  let lastError: unknown = null;

  const attempt = async (model: string) => {
    tried.add(model);
    const generative = genAI.getGenerativeModel({
      model,
      systemInstruction,
      // Headroom for models whose internal "thinking" counts against the cap;
      // the system prompt keeps visible answers short.
      generationConfig: { temperature: 0.6, maxOutputTokens: 8192 },
    });
    // The timeout only covers the wait for Gemini to accept the request; once
    // the answer is streaming, only the caller's signal can cancel it.
    const controller = new AbortController();
    const forward = () => controller.abort();
    if (signal?.aborted) controller.abort();
    else signal?.addEventListener('abort', forward, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ATTEMPT_TIMEOUT_MS);
    try {
      const result = await generative.generateContentStream({ contents }, { signal: controller.signal });
      workingModel = model;
      return { model, result };
    } catch (err) {
      signal?.removeEventListener('abort', forward);
      throw timedOut ? new AttemptTimeoutError() : err;
    } finally {
      clearTimeout(timer);
    }
  };

  for (const model of candidateModels()) {
    try {
      return await attempt(model);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      logFailure(model, err);
      if (!shouldTryAnotherModel(err)) throw toTutorError(err);
    }
  }

  // Every configured name failed in a way another model might fix.
  const discovered = await discoverModel(apiKey);
  if (discovered && !tried.has(discovered)) {
    try {
      return await attempt(discovered);
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
      logFailure(discovered, err);
    }
  }

  throw toTutorError(lastError);
}

/** Text of a streamed chunk; throws a readable TutorError for blocked answers. */
export function chunkText(chunk: { text: () => string }): string {
  try {
    return chunk.text();
  } catch (err) {
    if (err instanceof GoogleGenerativeAIResponseError) {
      throw new TutorError("I can't help with that one. Try rephrasing your question.", 422);
    }
    throw err;
  }
}

/** User-facing message for an error that happens after streaming started. */
export function midStreamMessage(err: unknown): string {
  if (err instanceof TutorError) return err.message;
  const status = statusOf(err);
  if (status === 429) return 'The tutor hit its usage limit mid-answer. Please try again in a minute.';
  return 'The answer was interrupted. Please try again.';
}
