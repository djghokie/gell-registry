# Registry Consolidation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One `Registry` (a bare `State` subclass) in gell-registry, describe helpers in gell-metadata, and every other
registry implementation removed.

**Architecture:** `Registry extends State` stores declarations under `nameOf(def)` (default `def.name`) with no
checks. Describing declarations as plain data moves to `gell-metadata/describe`. gell-discover returns three
Registries (`types`, `events`, `snapshots`) and callers read them with `snapshot()`.

**Tech Stack:** Node 22 (`source ~/.nvm/nvm.sh; nvm use 22`), CommonJS, mocha 8, gell-state 1.x, lodash.

**Spec:** `gell-registry/docs/superpowers/specs/2026-12-03-registry-consolidation-design.md`

## Global Constraints

- Every repo lives under `/Users/dan/projects/gell/<package>`; run tests with `npm test` in that repo
- No code comments or doc blocks in new code; remove the doc blocks of code you rewrite
- Tests use real classes (`Registry` from gell-registry, real modules), never hand-written stubs
- One module per test file, mirroring the module's path
- Read `State` through `get`/`snapshot`/`snapshotAttribute`; declarations are objects, so `get` returns them as is
- Registry has no asserts, no duplicate checks, no required-name checks; registering a name again overwrites it
- `Types` (`gell-registry/types.js`), `gell-registry/event.js`, `gell-registry/type.js` do not change
- bh-incubator is not touched
- Never commit without the user's explicit approval; never push or publish. Each task ends at "ask to commit"; the
  user publishes (tag push) where a task says so, and the next task that depends on it waits for that

## Review Focus

- A definition without a name (default `nameOf`) must not throw; it is stored under `undefined` (Task 1 test)
- `describeDefinition(undefined)` returns `undefined`, so `store.query.run` and `store.named.query` keep answering a
  missing query with 404 (Task 2 test; Task 5 runs the existing run/query tests)
- Describing must not hand out the declaration's own objects: mutating a described event's trigger roles must not
  change the module (Task 2 test)
- Discovery of a module named in two places: the later one overwrites, `names()` lists it once (Task 1 overwrite
  test; Task 5 relies on it)
- Discovery must skip what the old registry skipped: effect-only modules, `__metadata` without a name, a type without
  `TYPE` or `model.name`, helper modules (Task 5 tests)

---

### Task 1: gell-registry 0.4.0 — bare Registry

**Files:**
- Modify: `gell-registry/registry.js`
- Modify: `gell-registry/package.json` (version `0.4.0`)
- Test: `gell-registry/test/test-registry.js` (rewrite)

**Interfaces:**
- Produces: `const { Registry } = require('gell-registry')`;
  `new Registry(nameOf = def => def.name)`, `register(def) -> def`, `registerModule(module) -> void`,
  `names() -> Iterator<string>`, plus `get`, `snapshot` from State. No `describe` method.

- [ ] **Step 1: Rewrite `test/test-registry.js`** with `describe('Registry')` and these cases:
  - `register` stores by `def.name`: `assert.strictEqual(registry.get('unittest.one'), def)`
  - `register` returns the def: `assert.strictEqual(registry.register(def), def)`
  - custom naming: `new Registry(m => m.__metadata.name)`; registering `{ __metadata: { name: 'unittest.event' }, action() {} }` → `get('unittest.event')` is the module
  - overwrite: registering two defs named `unittest.one` → `get` returns the second; `Array.from(names())` is `['unittest.one']`
  - no checks: `assert.doesNotThrow(() => registry.register({ description: 'no name' }))`
  - `registerModule({ one, two })` → sorted names `['unittest.one', 'unittest.two']`; registers by def name, not export name (`get('exportName') === undefined`)
  - `names()` empty → length 0; registration order `['unittest.b', 'unittest.a']`
  - `snapshot()` → `deepStrictEqual(registry.snapshot(), { 'unittest.one': def })` and `snapshot()['unittest.one'].filter === def.filter` (functions kept)
  - `registry.describe === undefined`
- [ ] **Step 2: Run** `npm test` → the new overwrite/no-check/custom-naming/describe cases FAIL
- [ ] **Step 3: Rewrite `registry.js`**: `class Registry extends State`, constructor stores `nameOf` (call `super()`
  first), `register(def)` does `this.set(this.nameOf(def), def); return def;`, `registerModule` and `names` as today.
  Drop `assert` import and the class doc block. Export stays `module.exports = { Registry }`. Bump version to `0.4.0`.
- [ ] **Step 4: Run** `npm test` → all pass (test-types, test-event, test-type unchanged)
- [ ] **Step 5: Ask the user to commit** (`gell-registry`, branch `main`; includes the spec and this plan) and to
  publish 0.4.0. Tasks 2–6 wait for 0.4.0 on npm (`npm view gell-registry version`).

### Task 2: gell-metadata 0.1.0 — describe helpers, snapshots, first release

gell-metadata has uncommitted work (README, package.json, test edits, staged `registry.js`/`test/test-registry.js`
deletions, untracked `domain/`, `registry-events.js`, `registry-types.js`). Keep all of it; this task builds on it.

**Files:**
- Create: `gell-metadata/describe.js`
- Create: `gell-metadata/test/test-describe.js`
- Modify: `gell-metadata/snapshot/all.js`, `gell-metadata/snapshot/describe.js`
- Modify: `gell-metadata/test/snapshot/test-all.js`, `gell-metadata/test/snapshot/test-describe.js`
- Modify: `gell-metadata/package.json`
- Create: `gell-metadata/.github/workflows/publish.yml` (copy of `gell-dispatch/.github/workflows/publish.yml`)
- Delete: `gell-metadata/registry-events.js`, `gell-metadata/registry-types.js` (untracked; ask the user before
  deleting, since untracked files cannot be recovered)

**Interfaces:**
- Consumes: `Registry` (Task 1)
- Produces: `require('gell-metadata/describe')` →
  - `normalizeParameters(params) -> Array<{ name, type, optional }>` (copy of `gell-dispatch/util/parameters.js`)
  - `describeDefinition(def) -> { name, description, parameters } | undefined` (`name` from `def.name`,
    `parameters` via `normalizeParameters`; `undefined` when `def` is undefined)
  - `describeEvent(module) -> { name, description, triggers }` (from `gell-dispatch/kind/event.js`, but taking the
    module and reading `module.__metadata`)
  - `describeType(module) -> { name, type, attributes: string[] }` (from `gell-dispatch/kind/type.js`, with its
    `attributeNames` helper)
  - snapshots: context `{ registry_, describe = describeDefinition }`

- [ ] **Step 1: Write `test/test-describe.js`**, one `describe` block per export:
  - `normalizeParameters`: the six cases of `gell-dispatch/test/util/test-parameters.js`, unchanged
  - `describeDefinition`: `undefined` → `undefined`; functions dropped →
    `{ name: 'unittest.one', description: '"unittest.one" definition', parameters: [] }`; no parameters →
    `{ name: 'unittest.bare', description: undefined, parameters: [] }`; string/object params →
    `[{ name: 'id', type: 'string', optional: false }, { name: 'status', type: 'string', optional: true }, { name: 'limit', type: 'number', optional: false }]`
  - `describeEvent`: the describe cases of `gell-dispatch/test/kind/test-action.js` (full triggers, no triggers →
    `{}`, mutating `.triggers.action.roles` leaves the module's `['admin']`), called as `describeEvent(MODULE)`
  - `describeType`: the three describe cases of `gell-dispatch/test/kind/test-type.js`, called as `describeType(SESSION)`
- [ ] **Step 2: Run** `npm test` → FAIL, `Cannot find module '../describe'`
- [ ] **Step 3: Implement `describe.js`** with the four exports above
- [ ] **Step 4: Add snapshot tests**: in `test/snapshot/test-all.js`, `it('describes entries with the context describe function')`
  using `new Registry(m => m.__metadata.name)` holding one action module and `context: { registry_, describe: describeEvent }`
  → `[describeEvent(module)]`; in `test/snapshot/test-describe.js`, the same for one name. Existing cases (default
  `describeDefinition`) stay.
- [ ] **Step 5: Run** `npm test` → the two new cases FAIL
- [ ] **Step 6: Change both snapshots** to read `describe` from context with default `describeDefinition` and call
  `describe(registry_.get(name))`. `all.js`'s unused `store` resolve goes.
- [ ] **Step 7: Package**: version `0.1.0`; `repository`/`homepage` as in gell-dispatch with
  `djghokie/gell-metadata`; devDependency `gell-registry: ^0.4.0`; `npm install`; add `publish.yml`
- [ ] **Step 8: Delete** `registry-events.js`, `registry-types.js` (after the user's OK). Leave `domain/` (not in spec).
- [ ] **Step 9: Run** `npm test` → all pass
- [ ] **Step 10: Ask the user to commit** (branch `main`) and to publish 0.1.0. Task 5 waits for it.

### Task 3: gell-dispatch 0.3.0 — remove registry and kinds

**Files:**
- Delete: `gell-dispatch/registry.js`, `gell-dispatch/kind/`, `gell-dispatch/util/parameters.js`
- Delete: `gell-dispatch/test/test-registry.js`, `gell-dispatch/test/kind/`, `gell-dispatch/test/util/test-parameters.js`
- Modify: `gell-dispatch/package.json` (version `0.3.0`)
- Keep: `gell-dispatch/docs/superpowers/` (history)

- [ ] **Step 1: `git rm`** the files above; bump version
- [ ] **Step 2: Verify** `grep -rn "registry\|kind/\|util/parameters" --include='*.js' . | grep -v node_modules` → no hits
- [ ] **Step 3: Run** `npm test` → all pass
- [ ] **Step 4: Ask the user to commit** (branch `master`) and to publish 0.3.0. Task 5 waits for it.

### Task 4: gell-aws-dynamodb 1.1.0 — gell-registry 0.4.0

**Files:**
- Modify: `gell-aws-dynamodb/package.json` (version `1.1.0`, `gell-registry: ^0.4.0`)

- [ ] **Step 1: Upgrade**: `npm install gell-registry@^0.4.0`; set version `1.1.0`
- [ ] **Step 2: Run** `npm test` → all pass (no test expects duplicate or unnamed rejection; if one fails on that,
  change it to the overwrite / no-throw behaviour)
- [ ] **Step 3: Ask the user to commit** (branch `master`) and to publish 1.1.0. Task 5 waits for it.

### Task 5: gell-promote — three registries from discovery, describeDefinition

**Files:**
- Modify: `gell-promote/gell-discover/node.js`, `gell-promote/gell-discover/webpack.js`
- Delete: `gell-promote/gell-discover/domain/registry.js`, `gell-promote/test/gell-discover/test-registry.js`
- Modify: `gell-promote/test/gell-discover/test-node.js`
- Modify: `gell-promote/gell-runtime/mocha.js:111`, `gell-promote/gell-stereotype/ut/mocha.js:29`,
  `gell-promote/test/gell-document/test-document.js:29`, `gell-promote/test/gell-job/bootstrap.js:39`
- Modify: `gell-promote/gell-aws-dynamodb/snapshot/{queries,query,operations,operation}.js`,
  `gell-promote/gell-aws-dynamodb/action/run.js:83`
- Modify: `gell-promote/package.json`

**Interfaces:**
- Consumes: `Registry` (Task 1), `describeDefinition` from `gell-metadata/describe` (Task 2)
- Produces: `discoverModules(paths=[]) -> { types: Registry, events: Registry, snapshots: Registry }`;
  `events`/`snapshots` named by `m => m.__metadata.name`, `types` by `m => m.model.name`

- [ ] **Step 1: Upgrade deps**: `gell-registry ^0.4.0`, `gell-dispatch ^0.3.0`, `gell-aws-dynamodb ^1.1.0`, add
  `gell-metadata ^0.1.0`; `npm install`
- [ ] **Step 2: Rewrite `test/gell-discover/test-node.js`** (fixtures in `test/gell-discover/modules`):
  - no paths → `events.snapshot()`, `snapshots.snapshot()`, `types.snapshot()` each `{}`
  - `events.get('unittest.event')` is `require('./modules/event')`; `Array.from(events.names())` is `['unittest.event']`
  - `snapshots.get('unittest.snapshot')` is the snapshot module; not in `events`
  - `types.get('UNITTEST#TYPE')` is the type module
  - new fixture dir `test/gell-discover/modules-extra/`: `both.js` (`unittest.both`, `action` and `api`),
    `effect-only.js` (named, only `effect`), `unnamed.js` (`__metadata: {}` with `action`), `untyped.js` (model with
    name, no `TYPE`), `nameless-type.js` (`TYPE`, model without name), `helper.js` (a plain function export)
  - discovering `modules-extra` → events names `['unittest.both']`, snapshots names `['unittest.both']`, types names `[]`
  - discovering `[modules, modules]` → `Array.from(events.names())` is `['unittest.event']` (overwrite, listed once)
- [ ] **Step 3: Run** `npx mocha test/gell-discover/test-node.js` → FAIL
- [ ] **Step 4: Rewrite `node.js`**: build the three Registries; `requireAll`'s `resolve` sorts each module: if
  `__metadata && __metadata.name`, register in `events` when it has `action` and `snapshots` when it has `api`;
  else if `TYPE && model && model.name`, register in `types`; return the module. Return `{ types, events, snapshots }`.
  `webpack.js` returns three empty Registries. Remove both doc blocks and the `domain/registry` require.
- [ ] **Step 5: Delete** `gell-discover/domain/registry.js` and `test/gell-discover/test-registry.js` (`git rm`);
  update `test/gell-discover/test-webpack.js`'s skipped test to expect `{ types, events, snapshots }`
- [ ] **Step 6: Update callers** to `const { events, snapshots } = discover(paths)` and
  `Object.assign(this.events, events.snapshot())` (same for snapshots); test-document and gell-job bootstrap use
  `events.snapshot()`
- [ ] **Step 7: Dynamodb snapshots and run**: `const { describeDefinition } = require('gell-metadata/describe')`;
  replace `registry_.describe(name)` / `store.queries.describe(name)` / `store.operations.describe(name)` with
  `describeDefinition(<registry>.get(name))`
- [ ] **Step 8: Run** `npm test` → all pass (baseline 268 passing, 3 pending, minus test-registry's cases, plus new)
- [ ] **Step 9: Verify** `grep -rn "__events\|__snapshots\|__types\|domain/registry" --include='*.js' . | grep -v node_modules` → only `gell-stereotype/dispatch/resolver.js:122` doc text; leave it
- [ ] **Step 10: Ask the user to commit** (branch `main`)

### Task 6: gell-namespace, gell-user — gell-registry 0.4.0

**Files:**
- Modify: `gell-namespace/package.json` (`gell-registry: ^0.4.0`, version `0.1.1`)
- Modify: `gell-user/package.json` (`gell-registry: ^0.4.0`, version `0.2.1`)

gell-session has no gell-registry dependency; nothing to do there.

- [ ] **Step 1: Upgrade** each: `npm install gell-registry@^0.4.0`, bump version
- [ ] **Step 2: Run** `npm test` in each → all pass
- [ ] **Step 3: Ask the user to commit** each (both on `main`) and publish
