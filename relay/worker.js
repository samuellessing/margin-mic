// Turns one sentence into speech with Gemini, so the API key never reaches the page.
// The key is a secret, set with `wrangler secret put GEMINI_KEY`. It is never in this repository.
import { DurableObject } from 'cloudflare:workers';

const VOICES = ['Sulafat', 'Charon', 'Kore', 'Iapetus', 'Vindemiatrix'];
const AUDIO_TYPES = new Set(['audio/wav', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg']);
const VOCAB = ['pause', 'resume', 'unpause', 'annotate', 'underline', 'highlight', 'scratch that', 'go back', 'skip ahead', 'faster', 'slower', 'read my notes', 'change voice', 'save my notes', 'open another'];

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
    const raw = await req.text();
    if (raw.length > 2_200_000) return fail(413, 'large');
    let q; try { q = JSON.parse(raw); } catch { return fail(400, 'json'); }

    // Speech-to-text: transcribe a short spoken clip with Gemini
    if (typeof q?.audio === 'string') {
      const mime = AUDIO_TYPES.has(q.mime) ? q.mime : 'audio/wav';
      if (!q.audio.length || q.audio.length > 2_100_000) return fail(400, 'audio');
      const cost = Math.max(10, Math.ceil(q.audio.length / 1000));
      if (!await env.METER.get(env.METER.idFromName('all')).spend(cost, +env.DAILY_CHARS)) return fail(429, 'limit');
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'x-goog-api-key': env.GEMINI_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: env.STT_MODEL || 'gemini-3.5-transcribe', store: false,
          input: [{ type: 'audio', data: q.audio, mime_type: mime }],
          generation_config: { transcription_config: { language_codes: ['en-US'], custom_vocabulary: VOCAB } },
        }),
      }).catch(() => null);
      if (!r?.ok) { console.log('gemini stt', r?.status); return fail(502, r?.status === 429 ? 'busy' : 'hear'); }
      const j = await r.json();
      const parts = (j.steps ? j.steps.flatMap(s => s.content || []) : (j.outputs || [])).filter(c => c.type === 'text');
      const text = parts.map(c => c.text || '').join(' ').trim();
      return Response.json({ text }, { headers: cors });
    }

    if (raw.length > 8000) return fail(400, 'input');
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
