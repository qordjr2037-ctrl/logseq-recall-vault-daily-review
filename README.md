# Recall Vault Daily Review for Logseq

> **Free Readwise & Anki SM-2 alternative for Logseq** — Turn highlights, Kindle clippings, and Markdown notes into daily spaced-repetition review cards with zero cloud lock-in.
> **[Try the 5-second free browser demo (no signup)](https://qordjr2037-ctrl.github.io/workflow-playbooks/recall-vault/?src=gh-logseq)** · **[Automated Team / Pro Vault Sync](https://4eok.185.8.106.224.sslip.io/h/M118?utm_source=gh-logseq)**


Turn the passages you highlight in Logseq into a short daily review, so the ideas you marked come back to you before you forget them.

![Daily review panel](screenshot.png)

## What it does

- Collects every `^^highlighted^^` or `==marked==` passage in any block of your graph.
- Also collects every block on pages whose name starts with `highlights` (for example `highlights/Deep Work`), which is where many Kindle and read-later imports land.
- Shows a few cards a day in a small panel. Press **Got it** and the card comes back after 1, 3, 8 days and so on; press **Again** and it comes back tomorrow; **Skip today** moves it to tomorrow without changing its schedule.
- Click the page name under a card to jump to the block it came from.

Everything stays in your graph and the plugin settings. The plugin makes no network requests.

## Use

- Click the stacked-layers button in the top toolbar, or run **Recall Vault: Open daily review** from the command palette.
- **Recall Vault: Rescan graph for highlights** picks up new highlights right away.

New highlights first come up the day after they are found.

## Settings

| Setting | Default | |
|---|---|---|
| Cards per day | 20 | How many cards to review per day |
| Use highlighted text | on | `^^text^^` and `==text==` become cards |
| Highlight pages | `highlights` | Blocks on pages whose name starts with this become cards; leave empty to skip |
| Shortest highlight | 12 | Shorter passages are ignored |

## Install

From the Logseq marketplace: search for **Recall Vault Daily Review**.

Manually: download `logseq-recall-vault-daily-review-1.0.0.zip` from the [releases page](https://github.com/qordjr2037-ctrl/logseq-recall-vault-daily-review/releases), unzip it, turn on developer mode in Logseq settings, then **Plugins > Load unpacked plugin** and pick the unzipped folder.

## Recall Vault Pro

Recall Vault Pro is a separate paid web service that turns a set of highlights into a topic map, question cards and a one-page summary: https://4eok.185.8.106.224.sslip.io/h/M118?utm_source=logseq. This plugin works fully without it and never shows ads.

## Test

```
node test.js
```

## License

MIT
