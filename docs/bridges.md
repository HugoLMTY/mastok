# Bridges

Temporary links between two screens that do not share an account. Exported by `mastok/handoff`.

- [Pieces](#pieces)
- [Opening the dialog from a link](#opening-the-dialog-from-a-link)
- [When the relay cannot do "nearby"](#when-the-relay-cannot-do-nearby)
- [Requests over the dialog](#requests-over-the-dialog)
- [Failures, texts and style](#failures-texts-and-style)

A bridge is a temporary link between two screens that do **not** share an account (`relayTransport(...).bridge` in gesture-os).
The screen to reach (the "target") opens it, by a code or a QR, or by a "nearby" proposal; **nothing is received before the person
on that side accepts**; it works both ways while open; a mark stays visible on both screens; either side closes it. These pieces
read a plain `BridgeLike` (`offer`, `join`, `nearby`, `ask`, `accept`, `decline`, `close`, `setNearby`, `requests`, `open`,
`on('request' | 'opened' | 'closed' | 'declined' | 'expired' | 'nearby')`: a fake works; `canNearby()` and the `nearby` event are optional,
an object without them counts as able, and an `on` that does not know `nearby` is fine) and import nothing from gesture-os.
When the relay vouches for the account's holder, `peer.user` and `from.user` (optional strings) are shown first, the screen's name second.

## Pieces

```vue
<MBridgeDialog v-model="asking" :bridge="link.bridge" link-base="https://app.example/board">
  <template #qr="{ code, link }"><MyQr :text="link" /></template>      <!-- the app draws the QR with its own library -->
</MBridgeDialog>
<MBridgeRequests :bridge="link.bridge" placement="top" />               <!-- on the screen that was asked -->
<MBridgeMark :bridge="link.bridge" />                                   <!-- while a bridge is open -->
```

| Piece | What it is |
| --- | --- |
| `MBridgePanel` | the one panel to connect another account's screen, two tabs. **Recevoir**: a button gets a code (`offer()`), shown large and grouped (`ABC 234`) with a countdown, "Nouveau code", the `#qr` slot (`{ code, link }`), and the switch "Visible à proximité" (`setNearby`) with a line saying what it means. **Rejoindre**: an input that takes any case, spaces, dashes or a pasted link, formats it and joins as soon as it is complete (`join`), then "En attente de l'accord de l'autre écran…" until `opened`, `declined` or `expired`; below, "À proximité" (`nearby()`, a refresh button, `ask(handle)`; read the first time the tab is shown). Props `bridge`, `linkBase` (default: this page without its hash), `texts`, `tab` (v-model, `'receive'` \| `'join'`), `nearbyVisible` (v-model), `code` (v-model, see below), `nearby` (`boolean \| 'auto'`, default `'auto'`, see below), `closable`, `headingId`; emits `opened` (`{ id, name, user? }`, either side), `close`; slot `qr`. A plain panel: put it in a window or a sheet. |
| `MBridgeDialog` | a modal around the panel (`role="dialog"`, `aria-modal`, Tab kept inside, Escape and the backdrop close it, the focus comes back). Props `modelValue`, `bridge`, `linkBase`, `texts`, `tab`, `nearbyVisible`, `code`, `nearby`, `closeOnOpen` (true), `teleport` (false); the panel's slot and emits. Tab goes round the dialog's controls and then the buttons of the request cards (`MBridgeRequests`), wherever they are in the page. |
| `MBridgeRequests` | the incoming requests on the screen that was asked: "{name} demande à se relier à cet écran", **Accepter** / **Refuser**, one card per request, most recent first, gone on expiry. Cards are `role="alertdialog"` but take no focus (a drag in progress is not interrupted); Escape inside a card declines it. With `from.user` the card says "{user} demande à se relier à cet écran" and, below, "Depuis {name}". A polite `role="status"` line reads out each new request. Props `bridge`, `placement` (`'top'` \| `'bottom'`), `max` (3), `texts`, `teleport` (`string \| false`, default `false`). Absolute in the nearest positioned ancestor, above `MBridgeDialog` by default (`--mh-requests-z`); `teleport="body"` renders it in the body, `position: fixed` in the safe area, for an app whose ancestor makes a stacking context. |
| `MBridgeMark` | the pill that stays while a bridge is open: Lucide `link` and "Relié à {name}" (or "{n} écrans reliés"); with `peer.user` it says "Relié à {user}" and the screen goes to its `title`; it opens a menu to close each bridge ("Fermer le pont"), and says for a few seconds why one ended: "{name} a fermé le pont", "{name} s'est déconnecté", "Pont fermé après inactivité" (and "Pont fermé avec {name}" when this screen closed it). Props `bridge`, `texts`, `duration` (5000). |
| `useBridge(bridge)` | the state under them: `requests`, `open`, `closure`, the offer (`code`, `expires`, `remaining` ticking, `expired`, `offering`, `offerError`, `getOffer()`), `nearbyVisible` / `setNearby`, `nearbyAvailable` (`bridge.canNearby()`, updated by the `nearby` event, true when the object has no `canNearby`), the join (`status`: `idle`, `sending`, `waiting`, `opened`, `declined`, `expired`, `error`; `joinError`, `openedWith`, `join(text)`, `ask(handle)`, `resetJoin()`), `nearby`, `nearbyLoading`, `nearbyError`, `refreshNearby()`, and `accept`, `decline`, `close`. A failed `BridgeReason` becomes a text key. Subscriptions and the timer end with the scope. |
| `readBridgeCode(text)` / `bridgeLink(base, code)` / `groupBridgeCode(code)` | the same rules as gesture-os's helpers, kept here so nothing is imported. |
| `bridgeLabel(peerOrFrom)` | `user ?? name` of a peer or a request's `from` (a blank `user` counts as none): "Project of …" in the app's own lines. |

## Opening the dialog from a link

`code` is a v-model on `MBridgePanel` and `MBridgeDialog`: the join input shows it (cleaned like a typed code, a pasted link gives its code, shown as `ABC 234`), and a non-empty code that arrives, at mount or later, switches the tab to "Rejoindre". It never joins by itself: the person presses "Se relier" (a link must not open a request without a gesture). What the person types goes back out (the clean code, `ABC234`). The value is cleared (`''`) once the bridge opens, since the code is spent, and by "Réessayer"; a refusal, an expiry or an error keep it. While a join waits, the input is locked and an outside value is put back.

```vue
<MBridgeDialog v-model="asking" v-model:code="code" :bridge="link.bridge" />
<!-- const code = ref(readBridgeCode(location.hash) ?? ''); asking = code.value !== '' -->
```

## When the relay cannot do "nearby"

`nearby` is `'auto'` by default: the switch "Visible à proximité", its hint and the list "À proximité" show only while `bridge.canNearby()` is not false (the `nearby` event `{ available }` updates it; an object with neither always shows them). `false` always hides them, `true` always shows them. Hidden, the panel calls neither `setNearby` nor `nearby()`, and a `nearbyVisible` that was true goes back to false (the bridge is not told).

## Requests over the dialog

`MBridgeRequests` reads `--mh-requests-z`, which defaults to `calc(var(--mh-dialog-z, 60) + 10)`: it is above the dialog without any setting (it does not read `--mh-z`). A request card is not part of the dialog's element: a press on it does not close the dialog, answering does not close it either (it closes by itself when the bridge opens, `closeOnOpen`), and while the dialog is open Tab goes round the dialog's controls then the buttons of the cards. If an ancestor of the cards makes a stacking context (a `transform`, a `z-index` on a positioned parent) that keeps them under the dialog, give `teleport="body"` (or another selector). The dialog stays `aria-modal`: screen readers that treat the rest of the page as inert reach the cards through the live line, not through browsing.

## Failures, texts and style

Every failure is a plain sentence (`reasonUnknown` "Code inconnu ou expiré", `reasonRate` "Trop d'essais, réessayez dans une minute",
`reasonOwn` "Cet écran est déjà sur votre compte", `reasonAlready` "Déjà relié", `reasonBusy`, `reasonLimit`, `reasonOffline` "Pas de
connexion", `reasonClosed`, `reasonInvalid`). Texts follow the language and are replaceable: `provideMBridgeTexts({ accept: 'Accept' })` or the `texts`
prop (`MBRIDGE_DEFAULT_TEXTS`; `{name}`, `{n}`, `{time}`; `{user}` too in `requestTextUser` ("{user} demande à se relier à cet écran"), `requestFromScreen` ("Depuis {name}"), `markOneUser` ("Relié à {user}"); `markScreen` "Écran : {name}"; wherever a text said `{name}` for a screen that has a `user`, it now gets the holder's name). Keys: `panelLabel`, `dialogTitle`, `close`, `tabsLabel`, `tabReceive`, `tabJoin`,
`receiveIntro`, `getCode`, `newCode`, `codeLabel`, `codeExpires`, `codeExpired`, `qrLabel`, `nearbySwitch`, `nearbyHint`, `joinIntro`,
`joinInputLabel`, `joinPlaceholder`, `joinSubmit`, `joinSending`, `joinWaiting`, `joinOpened`, `joinDeclined`, `joinExpired`, `joinAgain`,
`joinCancel`, `nearbyTitle`, `nearbyRefresh`, `nearbyLoading`, `nearbyEmpty`, `nearbyAsk`, the nine `reason*`, `requestsLabel`, `requestText`,
`requestTextUser`, `requestFromScreen`, `accept`, `decline`, `markOne`, `markOneUser`, `markScreen`, `markMany`, `markMenuLabel`, `closeBridge`, `closeBridgeWith`, `closedByOther`, `closedLeft`, `closedIdle`,
`closedByMe`. Styling: the `--mh-` variables of [handoff](handoff.md), plus `--mh-code-size` (40px, the code), `--mh-dialog-z` (60), `--mh-requests-z` (the request cards, `calc(var(--mh-dialog-z, 60) + 10)`). Under
`prefers-reduced-motion` nothing slides. `playground/` has a `?bridge=1` page: two screens of two accounts over a fake relay in memory.
