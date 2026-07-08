# relay-manager

`<nostr-relay-manager>` — see, add and remove the page's relays (with live
connection status), persist choices, and load/publish your
[NIP-65](https://github.com/nostr-protocol/nips/blob/master/65.md) relay list.
**No build step.** One file: [`relay-manager.js`](relay-manager.js).

Part of [nostr-client](https://github.com/nostr-client) — a modular, composable
nostr client where each repo does one thing.

**Live demo:** https://nostr-client.github.io/relay-manager/

## Use

```html
<script type="module" src="https://nostr-client.github.io/relay-manager/relay-manager.js"></script>
<nostr-relay-manager></nostr-relay-manager>
```

It operates on the shared `defaultPool()`, so every component on the page
follows along. Choices persist in `localStorage`; re-apply them early in a
composed client with:

```js
import { applySavedRelays } from 'https://nostr-client.github.io/relay-manager/relay-manager.js'
applySavedRelays()
```

- live status dot per relay (green open · amber connecting · grey closed)
- **Load my NIP-65** — pull your kind-10002 relay list from the network
- **Publish as NIP-65** — sign and broadcast the current set
- fires `nostr:relays-changed` on `window`; new subscriptions use the new
  set (already-open ones are untouched — reload for a clean slate)

## License

AGPL-3.0-or-later
