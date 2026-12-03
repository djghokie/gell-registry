# Registry consolidation

## Intent

There are several Registry implementations across the gell packages. Consolidate them into one `Registry` class in
gell-registry and remove the others, so every package stores its named declarations the same way.

A Registry is a simple extension of gell-state's `State` that stores declarations of one kind (types, actions,
snapshots, named queries, operations, ...). It does not know what kind it holds, and it does no checking or
validation.

## Goals

- One `Registry` class, in gell-registry, used everywhere a registry of named declarations is needed
- Remove the other implementations:
  - gell-dispatch `registry.js` (Map based, with `kind/` objects that name, validate and describe)
  - gell-promote `gell-discover/domain/registry.js` (one legacy-`gell` State holding types, events and snapshots
    together, read through `__types`, `__events`, `__snapshots`)
  - gell-metadata `registry-events.js` and `registry-types.js` (unused legacy-`gell` copies of the discover
    registry and of `Types`)
- Each Registry instance holds one kind of declaration

## Non-goals

- `Types` (gell-registry/types.js) does not change at all. It stays a State subclass with its namespace behaviour
  (`register(name, model, namespace)`, `name()`, `instance()`, `clone()`, namespace ids under the `namespace`
  attribute). Consolidating it is a possible later step.
- bh-incubator is not migrated. It uses `gell-discover/domain/registry` and `gell-discover/node` (`__events`,
  `__snapshots`) through a gell-promote submodule pinned to an older commit (6de0437), which is already behind
  current gell-promote; it is updated separately when that submodule moves forward. gell-discover does not export a
  per-module sorting step for it.
- `gell-registry/event` (GELL#EVENT) and `gell-registry/type` (GELL#TYPE) are left in place, even though their only
  user (the gell-discover registry) goes away.

## Anti-goals

- Registry must not grow kind specific behaviour (naming rules per kind, validation, describe)
- Registry must not reject anything: no duplicate checks, no required-name checks

## Decisions

### Entries are the declarations themselves

A registry stores the declaration object as given (a named query, an operation, an action or snapshot module, a type
module), functions included. Callers that execute declarations (the store, the dispatch bus) get them back with
`get(name)`.

### Naming: an optional naming function, defaulting to `def.name`

```js
class Registry extends State {
    constructor(nameOf = def => def.name)
    register(def)            // stores def under nameOf(def); returns def
    registerModule(module)   // registers every value of module (e.g. a module's exports)
    names()                  // iterator of registered names
}
```

- `get(name)`, `snapshot()` and the rest come from `State`. `snapshot()` returns a plain `{ name: declaration }`
  map with the declarations themselves (verified: same object references, functions intact).
- Queries and operations use the default, so existing `register(def)` and `registerModule(module)` calls are
  unchanged.
- Other kinds pass a naming function, e.g. `new Registry(m => m.__metadata.name)` for actions and snapshots,
  `new Registry(m => m.model.name)` for types.
- Registering a name twice overwrites the earlier declaration (`State.set` behaviour).

### describe moves out of Registry, into gell-metadata

Describing a declaration as plain data is kind specific, so it moves out of Registry. The describe helpers live in
gell-metadata, not gell-registry, as functions in `gell-metadata/describe` (module name and layout my call; it is
separate from gell-metadata's existing `rule/describe.js`, whose `describeType(TYPE, TYPES)` describes a compiled
type, not a type module):

- `describeDefinition(def)`: today's `Registry.describe` for named queries and operations
  (`{ name, description, parameters: [{ name, type, optional }] }`)
- `describeEvent(module)`: from gell-dispatch `kind/event.js` (`describeEvent`), for actions and snapshots
- `describeType(module)`: from gell-dispatch `kind/type.js`
- `normalizeParameters(params)`: from gell-dispatch `util/parameters.js`, shared by the above

Each takes the declaration (`registry.get(name)`), not a registry.

### Validation moves to the callers

What gell-dispatch's kinds checked (an action module defines `action`, a snapshot defines `api`, a type defines
`TYPE`) is no longer done by any registry. gell-discover already sorts modules by these properties before
registering them; no other caller relied on the checks.

## Changes by package

Order follows the promote workflow: change a package, the user publishes it, then dependents are upgraded.

### 1. gell-registry (0.4.0)

- `registry.js`: rewrite as above; remove the asserts and `describe`
- tests: rewrite `test/test-registry.js` for the new behaviour (default and custom naming, overwrite,
  `registerModule`, `names`, `snapshot`); its current describe tests move to gell-metadata

### 2. gell-dispatch (0.3.0)

- remove `registry.js`, `kind/`, `util/parameters.js` and their tests (`test/test-registry.js`, `test/kind/`,
  `test/util/test-parameters.js`); the registry now lives in gell-registry, describing in gell-metadata
- `docs/superpowers/` registry spec and plan stay as history

### 3. gell-metadata (0.1.0, first npm release)

- add `describe.js` (exports listed above) with `test/test-describe.js`, built from gell-registry's current
  describe tests and gell-dispatch's kind and parameters tests
- remove `registry-events.js` and `registry-types.js`
- `gell.metadata.action(s)` and `gell.metadata.snapshot(s)` resolve `events` and `snapshots` Registries from deps (gell-discover's output) instead of the old `registry` with `__events`/`__snapshots`; their output is unchanged (the module's `__metadata`, gell-domain `describe` for api); test fixtures use real Registries (added after the final review)
- `gell.registry.all` and `gell.registry.describe` snapshots describe entries with a `describe` function from the
  context, defaulting to `describeDefinition` (keeps today's behaviour for store registries) (my call)
- gell-registry stays a devDependency, upgraded to ^0.4.0 (the snapshots only receive a registry)
- gell-metadata is not on npm yet: release it as 0.1.0 with the GitHub Actions publish workflow, repository and
  homepage fields, as done for gell-dispatch (my call), so gell-promote can depend on it

### 4. gell-aws-dynamodb (1.1.0)

- upgrade gell-registry to ^0.4.0 (currently ^0.2.0); no code change expected (it only uses `new Registry()`,
  `register`, `registerModule`, `get`)
- published as 1.1.0, since registries no longer reject duplicate or unnamed definitions (my call); gell-promote
  upgrades to it after it is published
- tests that expect duplicate or unnamed definitions to be rejected are removed or changed to the new behaviour

### 5. gell-promote

- `gell-discover/node.js` (and `webpack.js`): build three registries, `{ types, events, snapshots }`:
  - a module with `__metadata.name` goes to `events` if it defines `action`, to `snapshots` if it defines `api`
    (both if both)
  - a module with `TYPE` and `model.name` goes to `types`
  - returns `{ types, events, snapshots }`
- callers read plain maps with `snapshot()`: `gell-runtime/mocha.js`, `gell-stereotype/ut/mocha.js`,
  `test/gell-document/test-document.js`, `test/gell-job/bootstrap.js`
- remove `gell-discover/domain/registry.js` and `test/gell-discover/test-registry.js`; update
  `test/gell-discover/test-node.js`
- `gell-aws-dynamodb/snapshot/{queries,query,operations,operation}.js` and `gell-aws-dynamodb/action/run.js` use
  `describeDefinition(registry.get(name))` from `gell-metadata/describe` instead of `registry.describe(name)`
- `describeDefinition(undefined)` returns `undefined`, so `run.js` keeps answering a missing query with 404
- upgrade gell-registry to ^0.4.0, gell-dispatch to ^0.3.0, gell-aws-dynamodb to ^1.1.0; add gell-metadata ^0.1.0

### 6. Other dependents

gell-namespace, gell-user (and gell-session through tests) only use `Types` and `Registry` for store queries and
operations; upgrading gell-registry to ^0.4.0 there is a version bump with no code change expected.

## Approaches considered

- **Naming function at construction, optional, default `def.name` (chosen).** Existing query and operation calls
  are unchanged; other kinds pass a function once.
- Explicit name on every `register(name, def)` call: the barest Registry, but every register and registerModule
  call site changes. Rejected for the churn.
- `Types` as a Registry subclass with namespaces in their own Registry, or as a plain Registry with helper
  functions: deferred; `Types` is out of scope.

## Left to the builder

- exact test cases, and how each package's tests are reorganized (one module per test file, mirroring its path)
- whether gell-aws-dynamodb's tests need changes beyond the duplicate and unnamed checks
