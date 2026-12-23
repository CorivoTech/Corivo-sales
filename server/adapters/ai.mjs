import { request, notConfigured } from './http-client.mjs';
import { ApiError } from '../lib/http.mjs';

// Provider abstraction. Only server-side. AI is advisory and never performs
// binding actions (pricing commitments, discounts, closing deals, sending email).
export function aiStatus(config) {
  if (!config.ai.configured) {
    return notConfigured('AI Provider', ['AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL'].filter((k) => !process.env[k]));
  }
  return { name: config.ai.provider, status: 'CONFIGURED_UNVERIFIED', configured: true, connected: false, model: config.ai.model, testedAt: new Date().toISOString() };
}

function endpoint(config) {
  if (config.ai.provider === 'openai' || config.ai.provider === 'openai-compatible') {
    return (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '') + '/chat/completions';
  }
  if (config.ai.provider === 'anthropic') {
    return (process.env.AI_BASE_URL || 'https://api.anthropic.com/v1').replace(/\/$/, '') + '/messages';
  }
  throw new ApiError(400, `Unsupported AI provider: ${config.ai.provider}`, 'UNSUPPORTED_AI_PROVIDER');
}

export async function testConnection(config) {
  if (!config.ai.configured) return aiStatus(config);
  try {
    await generate(config, [{ role: 'user', content: 'Reply with OK.' }], { maxTokens: 8 });
    return { name: config.ai.provider, status: 'CONNECTED', configured: true, connected: true, model: config.ai.model, testedAt: new Date().toISOString() };
  } catch (e) {
    return { name: config.ai.provider, status: 'ERROR', configured: true, connected: false, error: e.message, testedAt: new Date().toISOString() };
  }
}

export async function generate(config, messages, { maxTokens = 600, temperature = 0.2 } = {}) {
  if (!config.ai.configured) throw new ApiError(503, 'AI provider is not configured', 'AI_NOT_CONFIGURED');
  const url = endpoint(config);
  if (config.ai.provider === 'anthropic') {
    const data = await request(url, {
      method: 'POST',
      headers: { 'x-api-key': config.ai.apiKey, 'anthropic-version': '2023-06-01' },
      body: { model: config.ai.model, max_tokens: maxTokens, temperature, messages },
      timeoutMs: 20_000,
      retries: 1,
    });
    return data?.content?.[0]?.text ?? '';
  }
  const data = await request(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.ai.apiKey}` },
    body: { model: config.ai.model, max_tokens: maxTokens, temperature, messages },
    timeoutMs: 20_000,
    retries: 1,
  });
  return data?.choices?.[0]?.message?.content ?? '';
}
