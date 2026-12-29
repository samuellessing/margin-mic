// Turns one sentence into speech with Gemini, so the API key never reaches the page.
// The key is a secret, set with `wrangler secret put GEMINI_KEY`. It is never in this repository.
import { DurableObject } from 'cloudflare:workers';

const VOICES = ['Sulafat', 'Charon', 'Kore', 'Iapetus', 'Vindemiatrix'];

export class Meter extends DurableObject {
  // Adds n characters to today's total, or refuses if that would pass the limit
  async spend(n, limit) {
    const day = new Date().toISOString().slice(0, 10), s = this.ctx.storage;
    const old = await s.get('use'), used = old?.day === day ? old.n : 0;
    if (used + n > limit) return false;
    await s.put('use', { day, n: used + n });
    return true;
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', ok = env.ORIGINS.split(',').includes(origin);
    const cors = { 'access-control-allow-origin': ok ? origin : 'null', vary: 'origin', 'cache-control': 'no-store' };
    const fail = (status, why) => Response.json({ why }, { status, headers: cors });
    if (!ok) return fail(403, 'origin');
    if (req.method !== 'POST') return fail(405, 'method');
    let q; try { q = JSON.parse((await req.text()).slice(0, 8000)); } catch { return fail(400, 'json'); }
    const text = typeof q?.text === 'string' ? q.text.trim() : '';
    if (!text || text.length > 1500 || !VOICES.includes(q.voice)) return fail(400, 'input');
    if (!await env.METER.get(env.METER.idFromName('all')).spend(text.length, +env.DAILY_CHARS)) return fail(429, 'limit');

    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': env.GEMINI_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.MODEL, store: false,
        input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: 'calm, clear audiobook narration' }] }] }],
        response_format: { type: 'audio', mime_type: 'audio/mp3' },
        generation_config: { speech_config: [{ voice: q.voice }] },
      }),
    }).catch(() => null);
    if (!r?.ok) { console.log('gemini', r?.status); return fail(502, r?.status === 429 ? 'busy' : 'voice'); }
    const j = await r.json(), a = (j.steps || []).flatMap(s => s.content || []).filter(c => c.type === 'audio').at(-1);
    if (!a?.data) return fail(502, 'empty');
    return new Response(Uint8Array.from(atob(a.data), c => c.charCodeAt(0)), { headers: { ...cors, 'content-type': 'audio/mpeg' } });
  },
};
