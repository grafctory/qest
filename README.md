# @grafctory/qest

[![npm][npm-badge]][npm]

[npm-badge]: https://img.shields.io/npm/v/@grafctory/qest
[npm]: https://www.npmjs.com/package/@grafctory/qest
[grafctory]: https://github.com/grafctory

Foundations for client-driven, queryable REST/JSON APIs.

**@grafctory/qest** is the data model module of the [Grafctory][grafctory] model-driven knowledge graph framework. It
standardises critical capabilities that vanilla REST/JSON APIs lack or implement in ad-hoc, non-portable ways:

- **Client-Driven**: clients specify what they need, retrieving complex envelopes in a single call
- **Queryable**: advanced filtering and aggregation, supporting faceted search and analytics
- **Localised Content**: full support for internationalised content with language-tagged dictionaries

Developers seek these features in frameworks like GraphQL; **@grafctory/qest** brings them to REST/JSON, achieving:

- **Familiar Patterns**: standard REST and JSON conventions, no new paradigms to learn
- **Simple Clients**: no specialised libraries, preprocessors, or code generators
- **Automated Servers**: model-driven development, dramatically reducing implementation effort
- **Standard Caching**: compatibility with CDNs and browser caches using standard GET requests

For a formal specification of the data model and query protocol, see the
[QEST: Queryable REST/JSON APIs](src/index.md) memo.

**@grafctory/qest** focuses on semantics and core data types, leaving validation, storage and publishing to the
modules built on its data model, such as [@grafctory/blue], [@grafctory/keep] and [@grafctory/gate].

[@grafctory/blue]: https://github.com/grafctory/blue
[@grafctory/keep]: https://github.com/grafctory/keep
[@grafctory/gate]: https://github.com/grafctory/gate

# Installation

```shell
npm install @grafctory/qest
```

> [!WARNING]
>
> TypeScript consumers must use `"moduleResolution": "nodenext"/"node16"/"bundler"` in `tsconfig.json`.
> The legacy `"node"` resolver is not supported.

# Usage

> [!NOTE]
>
> This section introduces essential concepts; for complete coverage, see the API reference:
>
> | Module                   | Description                      |
> |--------------------------|----------------------------------|
> | [@grafctory/qest][]       | Shared options and defaults      |
> | [@grafctory/qest/state][] | Resource state representation    |
> | [@grafctory/qest/model][] | Client-driven resource retrieval |

[@grafctory/qest]: https://grafctory.github.io/qest/modules/index.html

[@grafctory/qest/state]: https://grafctory.github.io/qest/modules/state.html

[@grafctory/qest/model]: https://grafctory.github.io/qest/modules/model.html

**@grafctory/qest** types define payload semantics and formats for standard REST operations:

| Method | Type         | Description                      |
|--------|--------------|----------------------------------|
| GET    | [Resource][] | Resource retrieval               |
| GET    | [Resource][] | Collection retrieval             |
| GET    | [Template][] | Client-driven resource retrieval |
| POST   | [Resource][] | Resource creation                |
| PUT    | [Resource][] | Complete resource state update   |
| PATCH  | [Patch][]    | Partial resource state update    |
| DELETE | none         | Resource deletion                |

[Resource]: https://grafctory.github.io/qest/types/state.Resource.html

[Patch]: https://grafctory.github.io/qest/types/state.Patch.html

[Template]: https://grafctory.github.io/qest/types/model.Template.html

[Criteria]: https://grafctory.github.io/qest/types/model.Criteria.html

[Projection]: https://grafctory.github.io/qest/types/model.Projection.html

[Dictionary]: https://grafctory.github.io/qest/types/state.Dictionary.html

## Resources

A [**Resource**][Resource] is a property map describing the state of a resource, with optional links to other resources:

```http request
GET https://data.example.com/products/123
```

```json
{
  "id": "https://data.example.com/products/123",
  "name": "Widget",
  "category": "Electronics",
  "tags": [
    "gadget",
    "featured"
  ],
  "vendor": "https://data.example.com/vendors/456",
  "price": 99.99,
  "inStock": true
}
```

The same format is used for complete resource updates:

```http request
PUT https://data.example.com/products/123
```

```js
({
    name: "Widget",
    category: "Electronics",
    tags: ["gadget", "premium"],
    vendor: "https://data.example.com/vendors/456",
    price: 79.99,
    // inStock                     // not included → deleted
});
```

A [**Patch**][Patch] changes some properties and keeps the rest:

```http request
PATCH https://data.example.com/products/123
```

```js
({
    tags: ["gadget", "premium"],   // replaced
    price: 79.99,                  // replaced
    inStock: null,                 // deleted
    // name                        // not included → kept
});
```

Nested resources and localised text are replaced whole, never merged. A property set to an empty array or an empty
object is deleted, just like one set to `null`. A patch on a missing resource never creates it.

## Client-Driven Retrieval

Client-driven retrieval lets clients specify exactly what data to retrieve from both single resources and collections.
Expansions and nested queries can be arbitrarily deep: no over-fetching of unwanted fields, no under-fetching requiring
additional calls to resolve linked resources.

This is the core contribution of **@grafctory/qest**: vanilla REST/JSON APIs lack a standard way for clients to control
retrieval, forcing them to accept fixed server responses or rely on ad-hoc query parameters. Client-driven retrieval
fills this gap, supporting precise control over responses while remaining fully compatible with standard HTTP caching.

> [!IMPORTANT]
>
> Client-driven retrieval is fully optional. Servers may provide defaults, typically derived from the underlying data
> model, preserving standard REST/JSON behaviour while enabling advanced capabilities when needed.

**Resources** — A [**Template**][Template] specifies which properties to retrieve from a single resource and how
deeply to expand linked resources.

```http request
GET https://data.example.com/products/123?<template>
```

where `<template>` is the URL-encoded JSON [**Template**][Template]:

```js
({
    id: {},
    name: {},
    price: {},
    vendor: {
        id: {},
        name: {},
    },
});
```

The response includes only the requested properties, with the linked `vendor` expanded to show just `id` and `name`:

```json
{
  "id": "https://data.example.com/products/123",
  "name": "Widget",
  "price": 99.99,
  "vendor": {
    "id": "https://data.example.com/vendors/145",
    "name": "Acme"
  }
}
```

**Collections** — A collection is reached through the resource that owns it, and constrained there: the entry naming
it carries the [**Criteria**][Criteria] for filtering, sorting, and pagination alongside the per-item keys. Those
keys are a nested [**Template**][Template], or a [**Projection**][Projection] for computed aggregates (faceted search
and analytics).

```http request
GET https://data.example.com/products/?<template>
```

where `<template>` is the URL-encoded JSON [**Template**][Template] whose `items` entry retrieves the collection and
constrains it:

```js
({
    items: {

        id: {},
        name: {},
        price: {},
        vendor: {
            id: {},
            name: {},
        },

        ">=price": 50,                // filter: price ≥ 50
        "<=price": 150,               // filter: price ≤ 150
        "^price": "asc",              // sort: by price ascending
        "#": 25,                      // limit: 25 results

    },
});
```

A single call returns exactly what the client requested:

- **projected**: product `id`, `name`, `price`
- **expanded**: linked `vendor` with only `id` and `name` (not its full state)
- **filtered**: `price` between 50 and 150
- **sorted**: by `price` ascending
- **paginated**: up to 25 results

```json
{
  "items": [
    {
      "id": "https://data.example.com/products/456",
      "name": "Gadget",
      "price": 59.99,
      "vendor": {
        "id": "https://data.example.com/vendors/145",
        "name": "Acme"
      }
    },
    {
      "id": "https://data.example.com/products/123",
      "name": "Widget",
      "price": 99.99,
      "vendor": {
        "id": "https://data.example.com/vendors/145",
        "name": "Acme"
      }
    },
    {
      "id": "https://data.example.com/products/789",
      "name": "Gizmo",
      "price": 129.99,
      "vendor": {
        "id": "https://data.example.com/vendors/236",
        "name": "Globex"
      }
    }
  ]
}
```

**Analytics** — A [**Projection**][Projection] replaces the nested template with computed property bindings, enabling
faceted search and analytics in a single call.

```http request
GET https://data.example.com/products/?<template>
```

where `<template>` groups products by category, counting each group and sorting by count:

```js
({
    items: {
        "category=category": {},         // grouping column (non-aggregate)
        "count=count:": {},              // count per group
        "^count:": "desc",               // sort groups by count descending
    },
});
```

A single call returns pre-aggregated category counts, ready for UI faceting or analytics dashboards:

```json
{
  "items": [
    {
      "category": "Electronics",
      "count": 150
    },
    {
      "category": "Home",
      "count": 89
    },
    {
      "category": "Garden",
      "count": 34
    }
  ]
}
```

## Localised Properties

Resource properties can hold localised text in a dictionary: a language map associating
[BCP 47](https://www.rfc-editor.org/rfc/rfc5646.html) language tags with text values:

```json
{
  "id": "https://data.example.com/products/123",
  "name": {
    "en": "Widget",
    "fr": "Bidule"
  },
  "description": {
    "en": [
      "Compact",
      "Durable"
    ],
    "fr": [
      "Compact",
      "Résistant"
    ]
  }
}
```

A [**Dictionary**][Dictionary] supports both single-valued and multi-valued forms per language. Within a single
dictionary, all values must be uniformly scalar or uniformly array, in the form the property declares: a state carrying
the other form under any tag is rejected as malformed. Language-neutral values are tagged with the
[`und`](https://iso639-3.sil.org/code/und) (Undetermined) language tag:

```js
({
    name: { und: "Widget" },
    tags: { und: ["compact", "durable"] },
});
```

Projections can target localised properties through tag-range placeholders. Each row carries a complete `Dictionary`
value (the entries for the tags the binding's pattern matches) rather than fanning out one row per tag:

```js
({
    items: {
        "id=id": {},
        "label=title": { "*": {} },         // all matching tags, as one Dictionary
    },
});
```

Localised properties can also be filtered and sorted through their **coalesced label**: the value, or values, resolved
from the dictionary by a request-level language priority (derived server-side, for example from
`Accept-Language`). Search (`~`) acts on the resolved label, and sort order (`^`) and focus (`+`) on its single-valued
form; the priority is supplied out of band, never in the query. See the [memo](src/index.md) for the full semantics.

# JSON-LD Foundations

[JSON-LD](https://www.w3.org/TR/json-ld11/) (JSON for Linked Data) is a [W3C](https://www.w3.org/) standard for
publishing linked data on the web. It extends JSON with web identifiers ([IRIs](https://www.rfc-editor.org/rfc/rfc3987))
to link resources across systems and domains, and to give property names precise, machine-readable meaning by mapping
them to shared vocabularies, a capability at the heart of the
[Web Data Activity](https://www.w3.org/2013/data/) (Semantic Web) and modern knowledge graphs.

**@grafctory/qest** defines a controlled JSON-LD subset designed to feel like plain idiomatic JSON, letting JavaScript
developers work with linked data using familiar REST/JSON patterns without mastering JSON-LD technicalities, while
retaining full compatibility with standard JSON-LD processors.

This controlled subset is specified by:

- [compacted documents](https://www.w3.org/TR/json-ld11/#compacted-document-form) with short property names and nested
  objects, just like regular JSON
- [ECMAScript identifiers](https://262.ecma-international.org/15.0/#sec-names-and-keywords) as property names
  ([terms](https://www.w3.org/TR/json-ld11/#terms)), enabling dot notation access;
  [JSON-LD keywords](https://www.w3.org/TR/json-ld11/#keywords) (`@id`, `@type`, etc.) and
  [blank node identifiers](https://www.w3.org/TR/json-ld11/#identifying-blank-nodes) are not allowed and must be mapped
  to identifiers via an application-provided [`@context`](https://www.w3.org/TR/json-ld11/#the-context) (for example,
  `"id": "@id"`); `@context` must also map property names to IRIs for semantic interoperability
- native JSON primitives (`boolean`, `number`, `string`) as values;
  [typed literals](https://www.w3.org/TR/json-ld11/#typed-values) with arbitrary datatypes are not allowed and must be
  represented as strings with [datatype coercion](https://www.w3.org/TR/json-ld11/#type-coercion) declared in `@context`
- [language maps](https://www.w3.org/TR/json-ld11/#language-indexing) for localised text;
  [`@none`](https://www.w3.org/TR/json-ld11/#dfn-none) keys for non-localised values in language maps are not allowed
  and must be handled using the [`und`](https://iso639-3.sil.org/code/und) (Undetermined) language tag
- [IRI references](https://www.w3.org/TR/json-ld11/#node-identifiers) for linking resources across systems and domains;
  data structures require absolute IRIs; codec functions handle conversion to/from root-relative forms

# Support

- Open an [issue](https://github.com/grafctory/qest/issues) to report a problem or to suggest a new feature
- Start a [discussion](https://github.com/grafctory/qest/discussions) to ask a how-to question or to share an idea

# License

This project is licensed under the Apache 2.0 License. See
[LICENSE](https://github.com/grafctory/qest?tab=Apache-2.0-1-ov-file) for details.

<sub>Grafctory™ is a trademark of Metreeca srl.</sub>
