# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> [!NOTE]
> Published as `@grafctory/qest` from version 0.15.1; earlier versions were published as `@metreeca/qest`.

## [Unreleased](https://github.com/grafctory/qest/compare/v0.17.0...HEAD)

### Changed

- Every package declares npm 11.5.1 or later in `engines`, next to Node.js 22.22.0, matching the npm release the
  packages are built and published with

## [0.17.0](https://github.com/grafctory/qest/compare/v0.16.0...v0.17.0) - 2026-12-17

### Added

- `Patch` payload for HTTP PATCH, with the `isPatch` guard and the `encodePatch` and `decodePatch` codecs: a patch
  replaces the properties it states, deletes those set to `null` and keeps the rest, following JSON Merge Patch
- Specification defines partial updates over PATCH: nested resources and localised text are replaced whole, the
  merged state is validated like a PUT payload, and a PATCH on a missing resource answers `404 Not Found`

### Changed

- **Breaking**: Upgrade `@grafctory/core` to `^0.16.0`; projects using Core alongside this package raise their own
  `@grafctory/core` dependency to `^0.16.0` as well, so that both packages share a single copy of Core

## [0.16.0](https://github.com/grafctory/qest/compare/v0.15.2...v0.16.0) - 2026-12-04

### Changed

- Specification lets servers reject a query beyond their retrieval limits with `422 Unprocessable Content` and a
  payload naming the exceeded limit, and forbids truncating pages, so every page a client receives is complete
- Malformed criteria errors name the offending value in their cause with consistent wording, for example
  `expected literal comparison value <…>` or `duplicate single-valued constraint <…>`
- **Breaking**: Upgrade `@grafctory/core` to `^0.15.0`; projects using Core alongside this package raise their own
  `@grafctory/core` dependency to `^0.15.0` as well, so that both packages share a single copy of Core

## [0.15.2](https://github.com/grafctory/qest/compare/v0.15.1...v0.15.2) - 2026-11-26

### Changed

- README introduces the package as part of the Grafctory framework, and bug reports by email go to `info@grafctory.dev`

## [0.15.1](https://github.com/grafctory/qest/compare/v0.15.0...v0.15.1) - 2026-11-24

### Changed

- Maintenance release with no change to the published API or behaviour

## [0.15.0](https://github.com/grafctory/qest/compare/v0.14.0...v0.15.0) - 2026-11-19

### Changed

- **Breaking**: Write criteria string values unquoted wherever the bare text decodes back as the same string, so shared
  and bookmarked URLs drop the `%22` noise; strings that would read as a boolean, `null`, a number, a quoted or tagged
  string, or the `*` wildcard stay double-quoted, and URLs already shared in quoted form keep decoding unchanged
- **Breaking**: Percent-encode criteria only where a URL query or form decoding requires it, so paths, `?`, `@`, `:`
  and non-ASCII text stay literal and spaces read as `+`; URLs already shared in encoded form keep decoding unchanged
- **Breaking**: Encode disjunctive matches and inclusive comparisons in their infix forms, so `?university=…` reads
  `university=…` and `>=startDate=…` reads `startDate>=…`; URLs in the prefixed forms keep decoding unchanged

### Fixed

- Decode a double-quoted `"*"` in `expression=value` criteria as a string rather than as the `*` wildcard

## [0.14.0](https://github.com/grafctory/qest/compare/v0.13.0...v0.14.0) - 2026-11-17

### Changed

- Admit locale alternatives in keyed unions outside projections, so a property mixing plain strings and localised text
  retrieves the plain strings as they stand and the localised text tag by tag; atomics keep reading it coalesced
- Merge union alternatives matching the same variant into one request, retrieved to the depth of the most demanding
  alternative: a template or locale alternative prevails over an atomic one on the variant they share
- Admit sort and focus expressions matching a grouping key over a multi-valued property, so grouped facet listings
  keep selected values on top, ahead of the remaining values, each tier ordered by the regular sort keys
- **Breaking**: Upgrade `@metreeca/core` to `^0.14.0`; projects using Core alongside this package raise their own
  `@metreeca/core` dependency to `^0.14.0` as well, so that both packages share a single copy of Core

### Fixed

- Document references and localised values as admitted sort focus targets, in line with the specification
- Correct the SPARQL realisation of aggregates in the backend appendix: missing and incompatible values are excluded
  before aggregating, so they no longer void `SUM`, `AVG`, `MIN` and `MAX` results over the remaining values

## [0.13.0](https://github.com/grafctory/qest/compare/v0.12.1...v0.13.0) - 2026-10-19

### Changed

- Default the codec base IRI to the `base` namespace of `@metreeca/core` (`base:/#`), superseding the `app` namespace:
  relative references now decode to `base:/` IRIs, and `base:/` IRIs encode to root-relative references
- Upgrade `@metreeca/core` to `^0.13.0`

## [0.12.1](https://github.com/grafctory/qest/compare/v0.12.0...v0.12.1) - 2026-10-14

### Changed

- Upgrade `@metreeca/core` to `^0.12.1`
- Published exports declare the `@metreeca/source` condition, resolving each entry point to its TypeScript source in
  checkouts linked for local development, while registry consumers keep resolving to the compiled `dist` modules

## [0.12.0](https://github.com/grafctory/qest/compare/v0.11.0...v0.12.0) - 2026-10-01

### Added

- Add the `isVacuous` guard, detecting values that carry no content at any nesting depth, such as `{}`, `[]`,
  `{ address: {} }` or `[{}]`, and treat fields holding them as omitted, deleted on state replacement

### Changed

- Let a union template span several nested-resource variants: it matches every variant admitting any of its
  properties, each retrieving the properties it admits, and is rejected only where a property is admitted by none.
  Spanning stops at the template's own properties: a nested template must fit a single variant's declaration whole
- Preserve projection rows whose bindings all resolve to no value: such a row is surfaced as the empty object `{}`,
  exempt from the dropping of empty values

### Fixed

- Specify how an object alternative of a keyed union reads when the property declares both a text and a nested-resource
  variant: a template where every key is a property declared by a nested-resource variant, a locale otherwise

## [0.11.0](https://github.com/grafctory/qest/compare/v0.10.0...v0.11.0) - 2026-10-01

### Added

- Add `Atomic` type and `isAtomic` guard for the atomic value template (`{}`), which retrieves a property's value as it
  stands: a literal, an unexpanded reference, or a localised property's coalesced label
- Add `Query<T>` type and `isQuery` guard for a retrieval node carrying its collection's constraints alongside its
  retrieval keys
- Add the `isCriterion` guard, holding a single `Criteria` entry to its operator's contract
- Add the `Slot` and `Cell` types and their `isSlot`/`isCell` guards, naming the value models of a `Template` entry, a
  cell or a projection, and of a `Projection` binding, a placeholder or a union of placeholders
- Add the `Aggregate` type, naming the transforms that summarise a set of values into a single result, and narrow the
  `isAggregate` guard to it

### Changed

- Rename `./resource` module to `./state`; rename `./template` module to `./model`
- Drop value mimicry from the retrieval model: every placeholder is a JSON object and every leaf is `{}`, so a template
  carries no value of its own and matches variants by form rather than by literal kind
- Attach collection constraints to the entry retrieving the collection instead of to a `[element, Selection?]` tuple:
  `{ items: [{ name: "" }, { "#": 25 }] }` becomes `{ items: { name: {}, "#": 25 } }`
- Retrieve a localised property coalesced through an `Atomic` and structurally through a `Locale` tag-range map
  whose entries are `Atomic`s; per-tag cardinality now follows the declared model
- Rename `Locales` to `Locale` and `isLocales` to `isLocale`
- Rename `isSelection` to `isCriteria` and `encodeSelection`/`decodeSelection` to `encodeCriteria`/`decodeCriteria`,
  matching the specification, which names a collection's constraints its criteria
- Parameterise `Union` by the form admitted per branch and admit `Locale` branches uniformly
- Withdraw the elision rule: `{}` is an `Atomic` rather than an omission, and every writable document denotes a
  request
- Require at least one entry in a `Template`, `Projection`, `Locale`, or `Union`: `isTemplate`, `isProjection`,
  `isLocale`, and `isUnion` reject `{}`, which is always an `Atomic`, while `decodeTemplate` accepts it as the empty
  retrieval model requesting the server defaults
- Reject `undefined` entries in a `Template`, `Projection`, `Locale`, or `Union`: the absent marker is admitted by
  `Resource` state only, and model entries left out are omitted from the map
- Realign to the renamed `@metreeca/core` values module, raising the minimum supported version to `^0.12.0`:
  `immutable` is imported from `@metreeca/core/values` in place of `@metreeca/core/structures`

### Removed

- Remove the `Placeholders` and `Model` umbrella types and their `isPlaceholders`/`isModel` guards, subsumed by
  `Placeholder` and `Query`
- Remove the `Instance<T>`, `Slots<T>`, `Index<T>`, and `Name<K>` inference utilities: type and cardinality are owned
  by the declared model, not by the retrieval model, so result typing is left to the caller
- Remove the `isVacuous` guard along with the elision rule it reported
- Remove the `app` default base IRI, superseded by the `app` namespace of `@metreeca/core`: codec operations now
  default `base` to `getNamespaceIRI(app)`

### Fixed

- Omit empty arrays, nested resources, and dictionaries from `encodeResource` output, as the data model requires
- Accept projection bindings with an empty expression (for example, `self=`) in `decodeProbe`, aligning the parser with
  `isBinding` and the specification

## [0.10.0](https://github.com/grafctory/qest/compare/v0.9.2...v0.10.0) - 2026-09-09

### Added

- Add `Union` and `Branch` types and `isUnion`/`isBranch` guards for keyed union-typed property templates with
  per-branch placeholders
- Add `Projection` type and `isProjection` guard for collection property projections mapping bindings to cell models
- Add `Selection` type and `isSelection` guard for collection filtering, sorting, and pagination constraints
- Add `Order` type, `isOrder` guard, and `getOrderPrecedence`/`getOrderDirection` accessors for `Selection` sort order
  direction and precedence
- Add `encodeSelection`/`decodeSelection` codecs for `Selection` form serialization
- Add `Placeholders`/`Placeholder` types and `isPlaceholders`/`isPlaceholder` guards for property template value forms
- Add `TransformSignature` type and expose per-transform signatures through the `Transforms` registry
- Add `Instance<T>`, `Slots<T>`, `Name<K>`, and `Index<T>` type-inference utilities deriving fetched resource shapes
  from templates
- Add `Pipe` and `Path` type aliases extracted from `Expression`
- Add `isSelector`, `isAggregate`, and `isVacuous` type guards
- Add `lower`, `upper`, `length` string transforms
- Add `format` option to `encodeTemplate` (`json`, `url`, or `base64`) with decoder auto-detection
- Add `indent` encoder option for pretty-printing encoded JSON output
- Add `lenient` decoder option to skip structural validation

### Changed

- Rename `./index` package export to `.` (root entry point)
- Rename `./state` module to `./resource`; rename `./model` module to `./template`
- Rename the `defaultBase` codec base IRI constant to `app`
- Split `CodecOpts` into separate `EncoderOpts` and `DecoderOpts` types
- Merge `Local`/`Locals` types into a unified `Dictionary` type; merge `isLocal`/`isLocals` into `isDictionary`
- Merge `LocalModel`/`LocalsModel` into a unified `Locales` template; merge their guards into `isLocales`
- Rename `ValuesModel` to `Template`; rename `isValuesModel` to `isTemplate`
- Rename `Criterion` to `Probe`; rename `isCriterion`/`encodeCriterion`/`decodeCriterion` accordingly
- Rename `encodeQuery`/`decodeQuery` to `encodeTemplate`/`decodeTemplate`
- Redefine `Model` as the single-value placeholder union (scalar, union branch, or localised), replacing the former
  resource projection model
- Redefine `Query` as an `[element, Selection?]` tuple (`[Union | Placeholder | Projection, Selection?]`); filtering,
  sorting, and pagination move to `Selection`
- Replace the `Transform` registry-entry object type with a closed string union validated by `isTransform`
- Require `Projection` `Binding` keys in the explicit `name=expression` form, dropping the bare-`Identifier`
  shorthand so the projection key space stays disjoint from `Template` identifier keys; reshape `Expression` to
  `{Pipe}{Path}` with a possibly empty pipe and path
- Drop the `Indexed`/`Indexable` property wrapper from `Resource` and `Template`; fields map directly to `Values` and
  `Placeholders`
- Match `Union` template placeholders against the property's declared variants by type compatibility alone, their value
  immaterial rather than positional index or value-domain membership: a branch retrieves every type-compatible variant,
  and one matching no variant is unsatisfiable and rejected; admit a `Locales` map as a branch within a `Projection`
  path crossing a union step to a localised property
- Rename the focus-ordering `Operator` from `*` to `+`
- Replace `zxx` language tag with `und` for language-neutral values
- Restrict `Locales` map keys to RFC 4647 basic language ranges (a subtag sequence or the standalone `*`); extended
  ranges (for example `de-*` or `*-CH`) are no longer accepted
- Require `@metreeca/core` `^0.10.0` for RFC 4647 basic-filtering language ranges and the reorganised module layout
- Reorder the total-ordering type tiers to `xsd:boolean` < `numeric` < `temporal` < `xsd:string`, ranking comparable
  temporal values ahead of plain strings (Sections 5.7.5, A.2.3); exclude XSD 1.1 temporal additions such as
  `xsd:dateTimeStamp` from the `temporal` type as non-portable opaque `xsd:string`
- Specify that a descending sort key reverses the entire total order, placing `undefined` last, and align the backend
  mapping to direction-dependent null placement (`NULLS FIRST`/`NULLS LAST`) (Sections 5.7.5, A.2.3)
- Migrate to the reorganised `@metreeca/core` API: `immutable` is imported from `@metreeca/core/structures`, `error`
  from `@metreeca/core`, and `encodeTemplate` requests the URL-safe base64 alphabet explicitly, keeping the
  `format: "base64"` output unchanged as unpadded base64url

### Removed

- Remove the `Indexed` type and `isIndexed`/`isIndexable` guards
- Remove the `Patch` type, `isPatch` guard, and `encodePatch`/`decodePatch` codecs
- Remove the `ValueModel` type and `isValueModel` guard, inlined into the placeholder union
- Remove the `sample` aggregate transform
- Remove the empty-string-keyed `{ "": … }` default placeholder form

### Fixed

- Extend the form codec to encode/decode nested containers via stacked postfix `@key` suffixes
- Reconstruct `Dictionary` objects from tagged form parameters during form decoding
- Accept plain strings and string arrays as `Dictionary`/`Locales` shorthands for language-neutral values

## [0.9.2](https://github.com/grafctory/qest/releases/tag/v0.9.2) - 2026-02-09

### Added

- Add `defaultBase` IRI constant (`app:/`) as default base for codec operations
- Add `index` module with `CodecOpts` configuration type
- Add generic `Indexed<T>` type for key-indexed property value containers
- Add `Model` type for resource projection models
- Add `ValuesModel` type for property projection specs
- Add `ValueModel`, `LocalModel`, `LocalsModel` types for model value variants
- Add `isValueModel()`, `isLocalModel()`, `isLocalsModel()` type guards
- Add `Binding` type for named computed expressions in projections
- Add `hours`, `minutes`, `seconds` time-component transforms to `Transforms` registry

### Changed

- Restrict `isReference()` to accept only absolute IRIs (was accepting relative)
- Rename `query` module to `model` (export path `./query` → `./model`)
- Migrate validators to composable `is*()` type guard pattern
- Remove `ascending`/`descending` sort direction values (use `asc`/`desc` instead)
- Extend `Resource` type to support `Indexed` property values
- Extend `ValuesModel` type to support indexed model containers
- Rename `Text`/`Texts` types to `Local`/`Locals` for language-tagged text maps
- Upgrade `@metreeca/core` dependency to `^0.9.18`

### Fixed

- Fix expression grammar to support empty expressions and aggregates without path
- Add `Tag` validation for `Local`/`Locals` language maps in resource validators
- Add `TagRange` validation for language-tagged projection keys in query validators
- Add `Identifier | Binding` key validation for projection entries in query validators
- Add `Identifier` key validation for resource and patch entries in state validators

### Removed

- Remove `@metreeca/type` dependency

## [0.9.1](https://github.com/grafctory/qest/releases/tag/v0.9.1) - 2025-12-10

### Added

- Query types for client-driven REST/JSON APIs with property criteria, filtering, ordering, and pagination
- State types for JSON-LD compatible resource representations
- Query string codecs supporting JSON and form-encoded formats
- Probe key codecs for encoding/decoding query operators
