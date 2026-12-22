# Changelog

## 2.1.2 — 2026-12-22

Pairs with any `aindy-runtime>=2.6.0`. Types only: no runtime behaviour changed.

### Fixed — `useAuth()` and `useSystem()` were typed `never` (runtime PLATFORM-TYPECHECK-1)

The contexts are JavaScript, built with `createContext(null)`, and each hook throws when the
value is null, so the generated declarations said `useAuth(): never` and `useSystem(): never`.
`never` accepts any property access, so a consumer's misspelt field type-checked. The hooks now
return `AuthContextValue` and `SystemContextValue`, exported from the package entry with
`AuthUser`, `SystemSnapshot`, `SystemRuntime` and `SystemStateSummary`. Against this release,
`tsc --noEmit` in aindy-runtime's `platform/` goes from 11 errors to 1 (its own `.css` import).

**A TypeScript consumer may see new errors** where it read a field these types don't declare:
those reads were never checked before. `AuthUser` declares `is_admin` plus the optional `sub`,
`email` and `exp` claims; read any other token claim through a cast.

## 2.1.1 — 2026-09-26

Pairs with any `aindy-runtime>=2.6.0`. Additive except one narrowed error mapping (below).

### Added — a per-call request timeout, `timeoutMs` (runtime FR-47)

Every request aborted at 30 s with no override. Creating an agent run is one synchronous request
that includes planning (an LLM call, routinely 30–40 s), so the console reported a failure for a
run the server created seconds later, and the owner submitted again: two duplicate runs in one
morning. `request()`, `requestAbsolute()` and everything built on them now take
`timeoutMs` (default `DEFAULT_TIMEOUT_MS` = 30000, unchanged). `0` arms no kit timer. An
invalid value falls back to the default, never to "no timeout". The 503 `Retry-After` retry keeps
the caller's value. `timeoutMs` is not forwarded to `fetch`.

### Changed — a 408 means the kit's own timer fired

Previously ANY abort became `ApiError(408, "Request timed out after 30 seconds.")`, including an
abort from the caller's own `signal`, which is untrue. A caller-initiated abort now rejects with
the `AbortError` itself. The 408 message names the timeout actually used. **A consumer that
caught `ApiError(408)` to detect its OWN aborts must check `err.name === "AbortError"`
instead.**

### Added — `_resetEnvelopeDetection` and `ENVELOPE_HEADER` exported from the package entry (runtime FR-45)

Both were declared in the published `.d.ts` but not exported from `dist/index.js`, so a
consumer's tests could not reset the envelope latch between cases. The only workaround was
test ordering. No behaviour change.

### Changed — `unwrapEnvelope`'s latch is documented where it is used

After the first stamped response, `unwrapEnvelope` is a no-op for everything, which is not what
its name says. The README and the function's doc comment now say so, and say that the cure for
an unstamped envelope is on the server (runtime FR-45).

## 2.1.0 — 2026-09-20

Pairs with `aindy-runtime>=2.6.0` for the new behaviour; against an older runtime nothing
changes. **Additive** — no consumer call site has to change.

### Fixed — `request()` reads `X-AINDY-Envelope`; a bare `{data: …}` row is no longer mistaken for an execution envelope (runtime FR-37, FR-19's client half)

The runtime has stamped `X-AINDY-Envelope: v1` on every canonical execution envelope since
2.6.0, and nothing in the kit read it: `request()` parsed the body and returned it, and
`unwrapEnvelope()` decided by shape (`"data" in response`). A bare row from a non-pipeline route
that happens to carry a `data` key was unwrapped as if it were an envelope — five surfaces
rendered blank with no error, and the consuming app carried eleven per-route workarounds.

Now `request()` (and `requestAbsolute()`) resolve the body from the header: when it is present
the body is unwrapped **there** (an envelope `error` surfaces as `ApiError`, as before), and the
result carries a non-enumerable mark that makes `unwrapEnvelope()` a no-op on it. Once the
backend has been seen stamping, an unstamped body is provably bare and is marked so it is never
shape-tested. A backend that has never stamped (a runtime older than 2.6.0) keeps the shape test
as the fallback, exactly as before — so nothing regresses against an older runtime, and nothing
is unwrapped twice when a payload's own `data` field exists.

`unwrapEnvelope(value)`'s signature is unchanged; every existing `.then(unwrapEnvelope)` keeps
working. New exports: `ENVELOPE_HEADER`, and `_resetEnvelopeDetection()` (a test seam).
Consumers can now delete per-route "is this route enveloped?" knowledge.

## 2.0.0 — 2026-08-02

Pairs with `aindy-runtime@2.0.0`. **Breaking**, because the runtime's registration contract
changed underneath us: registration no longer returns an access token.

### Breaking — `register()` no longer signs the user in

Against `aindy-runtime>=2.0.0`, `POST /auth/register` returns **202 with no token**. The
response is deliberately identical whether or not the address was already registered — that
uniformity is what closes the account-enumeration oracle, and a duplicate cannot be handed a
token.

`AuthContext.register()` previously read `response.access_token` and **threw** when it was
missing, so against a 2.x runtime every registration failed with a misleading *"Authentication
did not return an access token"*. It now resolves to:

```js
{ verificationSent: true, token: null }
```

**Callers must render "check your email" rather than navigating to an authenticated view.**

A 1.x runtime that still returns a token is tolerated — that path resolves to
`{ verificationSent: false, token }` and signs the user in as before, so the UI can be
upgraded ahead of the backend instead of requiring a lockstep deploy.

### Added — the rest of the v2 auth surface

- `verifyEmail(token)` / `AuthContext.verify()` — consumes the emailed link and signs the
  user in.
- `changePassword(current, next)` / `AuthContext.changeOwnPassword()` — **stores the returned
  token**, which is not optional: the change invalidates every session including this one, so
  keeping the old token 401s on the next request.
- `forgotPassword(email)` — resolves identically whether or not the address is registered.
  Do not branch on the result to tell the user whether an account exists.
- `resetPassword(token, newPassword)` — returns no token; the user signs in afresh.

### Changed — react-router peer range widened to `^6.0.0 || ^7.0.0`

Unblocks the platform SPA's react-router 7 upgrade, which was failing `npm ERESOLVE` against
this package's `^6.0.0` pin.

Verified rather than assumed: this package uses only `NavLink`, `Outlet`, `Navigate` and
`useLocation`, all stable across the v6→v7 boundary (that major's breaks were in the data
APIs). Lint and the library build both pass against `react-router-dom@7.18.2`. The dev
dependency stays on v6 so the default build continues to exercise the lower bound.

## [1.0.2] - 2026-05-28

### Fixed

- Added `repository` field to `package.json`, required for npm provenance validation.
- `loginUser`, `registerUser`, and `bootIdentity` now call `.then(unwrapEnvelope)` on
  the raw API response. Callers receive the unwrapped data payload directly instead of
  the `{ data: {...} }` envelope object.
- `bootIdentity` now correctly surfaces `system.runtime.boot_mode`, allowing
  `PlatformHomeRedirect` to route to `/agent` vs `/flows` after a successful login.
  Without the unwrap, `useSystem()` could not read `boot_mode` and the post-login
  redirect silently misfired.

> **Note:** 1.0.1 was tagged but never published to npm. The missing `repository` field
> caused provenance validation to fail during the OIDC publish attempt. 1.0.2 supersedes
> it with the same fixes plus the corrected metadata.
