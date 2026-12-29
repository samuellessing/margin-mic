# Margin Mic

Listen to a PDF and mark it up by voice. Open a PDF and it starts reading. Everything after that is spoken. Footnotes, page headers and page numbers are not read.

| Say | |
|---|---|
| pause, resume | |
| annotate… | adds your words in the margin |
| underline that, highlight the last sentence, underline the sentence about… | |
| scratch that | removes the last mark |
| go back, skip ahead, page five, start over | |
| faster, slower, change voice | |
| read my notes | |
| save, save my notes | the annotated PDF, or a Word file |
| open another | |
| what can I say | |

A tap anywhere also pauses and resumes.

**Open it:** https://samuellessing.github.io/margin-mic/ (Safari or Chrome)

## How it works

- `index.html` is the whole app. PDFs, marks and notes stay in the listener's browser.
- `relay/` is a small Cloudflare Worker that turns one sentence at a time into speech with Gemini. It holds the API key as a secret, answers only this page, and stops at a daily limit (`DAILY_CHARS`).
- `config.js` holds the relay's address. Without a connection the reading waits and carries on by itself.
- The browser's speech recognition hears the commands.

## Tests

    node test/core.test.mjs
    node test/app.mjs phone 390 844 1

## Update the relay

    cd relay
    npx wrangler deploy
    npx wrangler secret put GEMINI_KEY
