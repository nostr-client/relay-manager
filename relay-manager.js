/**
 * relay-manager.js — <nostr-relay-manager>: see, add, remove relays; load and
 * publish your NIP-65 relay list. No build step.
 *
 * Part of https://github.com/nostr-client — one repo, one thing.
 * License: AGPL-3.0-or-later
 *
 * Usage:
 *   <script type="module" src="https://nostr-client.github.io/relay-manager/relay-manager.js"></script>
 *   <nostr-relay-manager></nostr-relay-manager>
 *
 * Operates on the page's shared pool (defaultPool()). Choices persist in
 * localStorage and are re-applied by applySavedRelays() — call it (or just
 * import this module and connect the element) early in a composed client.
 * Fires 'nostr:relays-changed' on window after any change.
 * New subscriptions use the new set; already-open subscriptions are untouched.
 */

import { defaultPool, DEFAULT_RELAYS } from 'https://nostr-client.github.io/pool/pool.js'

const STORAGE_KEY = 'nostr-client:relays'

export function savedRelays() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(list) && list.length ? list : null
  } catch { return null }
}

function save(urls) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(urls)) } catch {}
}

/** Make the shared pool match `urls` (or the saved set). */
export function applySavedRelays(urls = savedRelays()) {
  if (!urls) return
  const pool = defaultPool()
  for (const url of urls) { try { pool.addRelay(url) } catch {} }
  for (const url of pool.urls) if (!urls.includes(url)) pool.removeRelay(url)
  window.dispatchEvent(new CustomEvent('nostr:relays-changed', { detail: { relays: pool.urls } }))
}

const TEMPLATE = /* html */ `
<style>
  :host { display: block;
    font-family: var(--nc-font, ui-sans-serif, system-ui, sans-serif);
    font-size: .9rem; color: var(--nc-ink, #201d26); max-width: 30rem; }
  .box { display: grid; gap: .6rem; padding: 1rem 1.1rem;
    background: var(--nc-surface, #fff); border: 1px solid var(--nc-line, #e9e6e0);
    border-radius: var(--nc-radius, 14px);
    box-shadow: var(--nc-shadow, 0 1px 2px rgb(32 27 51 / 4%), 0 6px 24px -10px rgb(32 27 51 / 10%)); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; }
  li { display: flex; align-items: center; gap: .6rem; padding: .45rem .6rem;
    background: var(--nc-inset, #f4f2ee); border-radius: var(--nc-radius-sm, 9px); }
  .dot { width: .55em; height: .55em; border-radius: 50%; flex: none;
    background: var(--nc-faint, #a8a4b0); }
  .dot.open { background: var(--nc-ok, #17864f); }
  .dot.connecting { background: #d9a514; }
  .url { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis;
    white-space: nowrap; font-family: var(--nc-mono, ui-monospace, monospace); font-size: .82em; }
  .x { cursor: pointer; border: none; background: none; color: var(--nc-faint, #a8a4b0);
    font: inherit; padding: 0 .3em; border-radius: 4px; }
  .x:hover { color: var(--nc-danger, #c93a3a); }
  form { display: flex; gap: .5rem; }
  input { font: inherit; flex: 1; min-width: 0; padding: .45em .7em; border-radius: 999px;
    border: 1px solid var(--nc-line, #e9e6e0); background: var(--nc-inset, #f4f2ee);
    color: inherit; font-family: var(--nc-mono, ui-monospace, monospace); font-size: .82em; }
  input:focus { outline: 2px solid var(--nc-accent, #7a5cff); outline-offset: 1px;
    border-color: var(--nc-accent, #7c3aed); }
  button { font: inherit; cursor: pointer; border: none; border-radius: 999px;
    padding: .45em 1.1em; font-weight: 600;
    background: var(--nc-accent, #7c3aed); color: var(--nc-accent-ink, #fff); }
  button.ghost { background: transparent; color: inherit;
    border: 1px solid var(--nc-line, #e9e6e0); font-weight: 500; }
  button:disabled { opacity: .45; cursor: default; }
  .nip65 { display: flex; gap: .5rem; flex-wrap: wrap; }
  .status { font-size: .78rem; color: var(--nc-soft, #6d6a76); white-space: pre-wrap; }
</style>
<div class="box">
  <ul id="list"></ul>
  <form id="add"><input id="url" placeholder="wss://relay.example.com" spellcheck="false"><button>Add</button></form>
  <div class="nip65">
    <button class="ghost" id="load65">Load my NIP-65</button>
    <button class="ghost" id="pub65">Publish as NIP-65</button>
    <button class="ghost" id="reset">Reset defaults</button>
  </div>
  <div class="status" id="status"></div>
</div>
`

class NostrRelayManager extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = TEMPLATE
    this.$ = (id) => this.shadowRoot.getElementById(id)
  }

  connectedCallback() {
    applySavedRelays()
    this.$('add').onsubmit = (e) => {
      e.preventDefault()
      this._change(() => defaultPool().addRelay(this.$('url').value.trim()))
      this.$('url').value = ''
    }
    this.$('reset').onclick = () => { applySavedRelays(DEFAULT_RELAYS); this._afterChange() }
    this.$('load65').onclick = () => this._load65()
    this.$('pub65').onclick = () => this._publish65()
    this._render()
    this._timer = setInterval(() => this._renderDots(), 2000)
  }

  disconnectedCallback() { clearInterval(this._timer) }

  _change(fn) {
    try { fn() } catch (err) { this.$('status').textContent = '✗ ' + (err.message || err); return }
    this._afterChange()
  }

  _afterChange() {
    save(defaultPool().urls)
    window.dispatchEvent(new CustomEvent('nostr:relays-changed', { detail: { relays: defaultPool().urls } }))
    this.$('status').textContent = 'applies to new subscriptions; reload for a clean slate'
    this._render()
  }

  _render() {
    const list = this.$('list')
    list.innerHTML = ''
    for (const [url, relay] of defaultPool().relays) {
      const li = document.createElement('li')
      const dot = document.createElement('span')
      dot.className = 'dot ' + relay.status
      dot.title = relay.status
      const span = document.createElement('span')
      span.className = 'url'
      span.textContent = url
      const x = document.createElement('button')
      x.className = 'x'
      x.textContent = '✕'
      x.title = 'remove'
      x.onclick = () => this._change(() => defaultPool().removeRelay(url))
      li.append(dot, span, x)
      list.append(li)
    }
  }

  _renderDots() {
    const items = this.$('list').children
    let i = 0
    for (const [, relay] of defaultPool().relays) {
      const dot = items[i++]?.firstChild
      if (dot) { dot.className = 'dot ' + relay.status; dot.title = relay.status }
    }
  }

  async _load65() {
    if (!window.nostrPubkey) { this.$('status').textContent = '✗ log in first'; return }
    this.$('status').textContent = 'looking for your relay list (kind 10002)…'
    const event = await defaultPool().get({ kinds: [10002], authors: [window.nostrPubkey] })
    const urls = (event?.tags ?? []).filter((t) => t[0] === 'r' && t[1]).map((t) => t[1])
    if (!urls.length) { this.$('status').textContent = 'no NIP-65 relay list found'; return }
    applySavedRelays(urls)
    save(defaultPool().urls)
    this.$('status').textContent = '✓ loaded ' + urls.length + ' relays from your NIP-65'
    this._render()
  }

  async _publish65() {
    const signer = window.nostrSigner
    if (!signer) { this.$('status').textContent = '✗ log in first'; return }
    try {
      const event = await signer.signEvent({
        kind: 10002,
        created_at: Math.floor(Date.now() / 1000),
        tags: defaultPool().urls.map((url) => ['r', url]),
        content: '',
      })
      const results = await defaultPool().publish(event)
      const ok = results.filter((r) => r.ok).length
      this.$('status').textContent = ok
        ? `✓ relay list published to ${ok}/${results.length} relays`
        : '✗ no relay accepted it'
    } catch (err) {
      this.$('status').textContent = '✗ ' + (err.message || err)
    }
  }
}

if (!customElements.get('nostr-relay-manager')) customElements.define('nostr-relay-manager', NostrRelayManager)
