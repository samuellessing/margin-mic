# Margin Mic

Listen to a PDF and mark it up by voice. Say “pause”, then “annotate…”, “underline that” or “highlight the last sentence”, then “resume”. Save the annotated PDF or a Word file of notes. Footnotes, page headers and page numbers are not read.

**Open it:** https://samuellessing.github.io/margin-mic/ (Safari or Chrome)

## How it works

- `index.html` is the whole app. PDFs, marks and notes stay in the listener's browser.
- `relay/` is a small Cloudflare Worker that turns one sentence at a time into speech with Gemini. It holds the API key as a secret, answers only this page, and stops at a daily limit (`DAILY_CHARS`).
- `config.js` holds the relay's address. When it is empty or out of reach, the device's own voice reads.
- The browser's speech recognition hears the commands.

## Tests

    node test/core.test.mjs
    node test/e2e.mjs phone 390 844 1

## Update the relay

    cd relay
    npx wrangler deploy
    npx wrangler secret put GEMINI_KEY
