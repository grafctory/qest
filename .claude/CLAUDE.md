---
title: Project Guidelines
description: Development guidelines and conventions for the @grafctory/qest package.
---

> [!CAUTION]
> [`.claude/skills/rfc-editor.md`](skills/rfc-editor.md) is a **LOCAL guidelines file**, not a registered Claude Code
> skill: **Read** it with the Read tool, do **not** invoke it via the Skill tool (`Skill(rfc-editor)` fails with
> "Unknown skill", since registered skills must live at `.claude/skills/<name>/SKILL.md`). Reading and applying it is
> **REQUIRED** before any work on the specs [`src/index.md`](../src/index.md): it enforces IETF editorial conventions
> (RFC 7322 structure, RFC 2119 / RFC 8174 requirement keywords, reference and citation style).

> [!CAUTION]
> **The template and resource types document the model; they are not expected to typecheck it.** Key types such as
> `Identifier` alias plain `string`, so index signatures admit binding keys, variant keys, tag ranges and constraint
> operators alike, and the forms are told apart at runtime by the validators, never by the compiler. Templates are
> normally produced by tooling rather than written by hand. **NEVER** raise weak structural discrimination, alias
> erosion, or missing compile-time checks as a finding: it is a known and accepted property of the design.
>
> **This extends to every consequence of that erosion, however it surfaces.** The retrieval types exist to *state* the
> model for readers and for TypeDoc; whether the compiler can tell two of them apart is immaterial. **NEVER** raise,
> in any phrasing:
>
> - a type that collapses or degenerates (a mapped type over a `string`-aliased key set, a generic that resolves to
>   the same type for every argument, a union whose arms are mutually assignable)
> - union arms, type parameters or branded slots that are "redundant", "subsumed", "buy nothing" or "document rather
>   than constrain" — naming the forms *is* their purpose
> - values or keys the types wrongly admit, or simplifications that would drop an arm to match what the compiler sees
>
> **Discrimination of every kind is out of scope, at compile time and at run time alike.** The types describe a wire
> format whose forms are told apart by the model: the server knows what to expect at each field. So **NEVER** raise
> ambiguity between forms, colliding key spaces (`Identifier` against `TagRange`, and the like), a literal that could
> be read as two forms, or a decoder or grammar that cannot classify a node standalone. Re-raising the same objection
> in fresh wording — "soundness", "the decoder can't tell", "the form isn't recoverable" — is the same violation.
>
> Review these types against the **wire format** instead: can every request the model admits be written down, does
> every writable document denote something, is the notation economical and regular, does each name read right, does
> the shape match the issue at hand. A finding that would vanish if forms were self-identifying is out of scope; a
> finding about a form that cannot be expressed, or notation that carries no information, is the point.

# References

- JSON-LD 1.1 W3C Recommendations:
	- [Core](https://www.w3.org/TR/json-ld11/) - Syntax and data model
	- [Processing API](https://www.w3.org/TR/json-ld11-api/) - Algorithms and number mapping
	- [Framing](https://www.w3.org/TR/json-ld11-framing/) - Document reshaping

- Parsing:
	- [peggy](https://peggyjs.org/) - Parser generator for JavaScript, compiling the query grammars
	  ([GitHub](https://github.com/peggyjs/peggy))
	- [Peggy Documentation](https://peggyjs.org/documentation.html) - Grammar syntax and API
	- [Parsing Expression Grammar (PEG)](https://en.wikipedia.org/wiki/Parsing_expression_grammar) - Formal grammar type

- Dependencies:
- [@grafctory/core](https://github.com/grafctory/core) - Core utilities and shared types

- Target backends (Appendix A companions, for the paywalled ISO standards):
	- [GQL Language Guide — Microsoft Fabric](https://learn.microsoft.com/fabric/graph/gql-language-guide) - GQL:2024
	  syntax reference
	- [ISO GQL documentation — Ultipa](https://www.ultipa.com/docs/gql/) - GQL:2024 functions and predicates reference
	- [GQL ANTLR4 grammar — TuGraph](https://github.com/TuGraph-family/gql-grammar) - formal ISO/IEC 39075 grammar

# NPM Scripts

- **`npm run clean`** - Remove dependencies and build artefacts
- **`npm run prime`** - Install dependencies from the lockfile
- **`npm run setup`** - Install dependencies and link sibling `@grafctory/*` repositories
- **`npm run peggy`** - Generate Peggy parsers (must be used before testing grammar changes)
- **`npm run build`** - Compile sources and generate docs
- **`npm run check`** - Run the test suite
- **`npm run proof`** - Serve live docs

> [!CAUTION]
> **`prime` and `setup` are not interchangeable.** Run `prime` when finalising a public release: `@grafctory/*` imports
> resolve to the published releases recorded in the lockfile. Run `setup` for local development against unpublished
> sibling branches: imports resolve to the working copies in the neighbouring repositories.

# Peggy Grammar Files

## Multiple Start Rules

**Generation** (CLI or build config):

```bash
npx peggy --allowed-start-rules rule1,rule2 grammar.pegjs
npx peggy --allowed-start-rules '*' grammar.pegjs  # Allow any rule
```

**Usage** (compiled parser):

```typescript
import * as parser from "./parsers/grammar.js";

// Use default start rule (first rule in grammar)
parser.parse(input);

// Use specific start rule
parser.parse(input, { startRule: "rule1" });
parser.parse(input, { startRule: "rule2" });
```
