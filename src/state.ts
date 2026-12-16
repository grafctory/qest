/*
 * Copyright © 2025-2026 Metreeca srl
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Resource state representation.
 *
 * Defines the JSON payloads carrying resource states and partial state updates through REST/JSON APIs. Values are
 * native JSON types, and localised text travels as dictionaries keyed by language tag.
 *
 * <img src="state.svg" alt="State type hierarchy" style="zoom: 1.75; display: block; margin: auto;" />
 *
 * **Data model**
 *
 * - {@link Resource} — Complete resource state (HTTP GET/PUT)
 * - {@link Patch} — Partial resource state update (HTTP PATCH)
 * - {@link Values} — Property value sets
 * - {@link Value} — Individual property values
 * - {@link Dictionary} — Localised text map (single- or multi-valued per tag)
 * - {@link Literal} — Primitive scalar value (`boolean`, `number`, `string`)
 * - {@link Reference} — Absolute IRI identifying a linked resource
 *
 * **Type guards**
 *
 * - {@link isResource} — checks if a value is a {@link Resource}
 * - {@link isPatch} — checks if a value is a {@link Patch}
 * - {@link isValues} — checks if a value is a {@link Values} set
 * - {@link isValue} — checks if a value is a {@link Value}
 * - {@link isDictionary} — checks if a value is a {@link Dictionary}
 * - {@link isLiteral} — checks if a value is a {@link Literal}
 * - {@link isReference} — checks if a value is a {@link Reference}
 * - {@link isVacuous} — checks if a value is vacuous, carrying no content
 *
 * **Codecs**
 *
 * - {@link encodeResource} — encodes a {@link Resource} as JSON
 * - {@link decodeResource} — decodes a {@link Resource} from JSON
 * - {@link encodePatch} — encodes a {@link Patch} as JSON
 * - {@link decodePatch} — decodes a {@link Patch} from JSON
 *
 * # Resource Operations
 *
 * ## Retrieving
 *
 * A {@link Resource} is a field map describing the state of a resource:
 *
 * ```http request
 * GET https://example.com/products/42
 * ```
 *
 * ```json
 * {
 *   "id": "/products/42",
 *   "name": "Widget",
 *   "price": 29.99,
 *   "available": true
 * }
 * ```
 *
 * Resources may include an IRI field mapped to `@id` in the application-defined JSON-LD `@context`, identifying the
 * resource globally. This field is usually named `id`, but the mapping is arbitrary. A state without such a
 * field represents an anonymous (blank) node, useful for nested structures that don't need their own identity:
 *
 * ```json
 * {
 *   "id": "/products/42",
 *   "name": "Widget",
 *   "price": 29.99,
 *   "dimensions": {
 *     "width": 10,
 *     "height": 5,
 *     "depth": 3
 *   }
 * }
 * ```
 *
 * Resources can link to other resources using IRI references or embedded descriptions. IRI references identify a
 * resource without describing its state, while embedded descriptions include the linked resource's properties:
 *
 * ```js
 * // IRI references: compact form linking to external resources
 *
 * ({
 *   "id": "/products/42",
 *   "name": "Widget",
 *   "price": 29.99,
 *   "vendor": "/vendors/acme",
 *   "categories": ["/categories/electronics", "/categories/home"]
 * })
 *
 * // Embedded descriptions: expanded form with linked resource properties
 *
 * ({
 *   "id": "/products/42",
 *   "name": "Widget",
 *   "price": 29.99,
 *   "vendor": {
 *     "id": "/vendors/acme",
 *     "name": "Acme Corp"
 *   },
 *   "categories": [
 *     { "id": "/categories/electronics", "name": "Electronics" },
 *     { "id": "/categories/home", "name": "Home" }
 *   ]
 * })
 * ```
 *
 * ## Creating
 *
 * A {@link Resource} serves as payload for HTTP POST operations:
 *
 * ```http request
 * POST https://example.com/products/
 * ```
 *
 * ```json
 * {
 *   "name": "Gadget",
 *   "price": 49.99,
 *   "categories": ["electronics", "home"],
 *   "available": true
 * }
 * ```
 *
 * > [!IMPORTANT]
 * > A nested resource state carrying properties beyond its identifier is accepted only where the application-defined
 * > data model declares its field as embedded. Validation rejects it everywhere else.
 *
 * ```js
 * // Using IRI references (always valid)
 *
 * ({
 *   "name": "Gadget",
 *   "price": 49.99,
 *   "vendor": "/vendors/acme"
 * })
 *
 * // Using nested states with only the identifier property (always valid)
 *
 * ({
 *   "name": "Gadget",
 *   "price": 49.99,
 *   "vendor": {
 *     "id": "/vendors/acme"
 *   }
 * })
 *
 * // Using nested states with additional properties (must be declared as embedded)
 *
 * ({
 *   "name": "Gadget",
 *   "price": 49.99,
 *   "vendor": {         // requires 'vendor' declared as embedded
 *     "id": "/vendors/acme",
 *     "name": "Acme Corp"
 *   }
 * })
 * ```
 *
 * ## Updating
 *
 * A {@link Resource} also serves as payload for HTTP PUT operations:
 *
 * ```http request
 * PUT https://example.com/products/42
 * ```
 *
 * ```js
 * ({
 *   "name": "Widget",
 *   "price": 79.99,
 *   "categories": ["electronics", "premium"]
 *   // available       // not included → deleted
 * })
 * ```
 *
 * > [!IMPORTANT]
 * > State replacement is total, so properties left out of the state are removed from the resource. Properties holding
 * > {@link isVacuous | vacuous} values, such as `[]` or `{}`, are deleted as well.
 *
 * ## Patching
 *
 * A {@link Patch} serves as payload for HTTP PATCH operations, changing some fields without restating the others:
 *
 * ```http request
 * PATCH https://example.com/products/42
 * ```
 *
 * ```js
 * ({
 *   "price": 39.99,        // replaced
 *   "description": null,   // deleted
 *   "categories": [],      // deleted
 *   "vendor": {            // replaced whole, never merged
 *     "id": "/vendors/acme",
 *     "name": "Acme Corp"
 *   }
 *   // name                // not included → kept
 * })
 * ```
 *
 * The merge follows {@link https://www.rfc-editor.org/rfc/rfc7396.html RFC 7396} for top-level fields, but never
 * descends into nested objects: a nested resource or a {@link Dictionary} replaces the stored value whole.
 *
 * > [!IMPORTANT]
 * > The merged state is read like a PUT payload, so a field left holding a {@link isVacuous | vacuous} value, such as
 * > `[]` or `{}`, is deleted like one set to `null`. Servers validate the merged state against their data model, never
 * > the patch alone. A patch targeting a missing resource is answered with `404 Not Found` and never creates it.
 *
 * ## Deleting
 *
 * HTTP DELETE operations remove the resource at the request URL (no payload is required):
 *
 * ```http request
 * DELETE https://example.com/products/42
 * ```
 *
 * # Value Types
 *
 * Each resource field holds a {@link Values | value set}: a scalar, a {@link Dictionary}, or an array of scalars.
 *
 * A {@link Value} is a single scalar:
 *
 * - {@link Literal} — primitive data (`boolean`, `number`, `string`)
 * - {@link Reference} — absolute IRI identifying a linked resource
 * - {@link Resource} — nested resource state
 *
 * A {@link Values} set extends {@link Value} with collection forms:
 *
 * - a {@link Dictionary} of localised text
 * - an array of {@link Value} elements, with mixed element types permitted
 *
 * > [!IMPORTANT]
 * > Arrays follow set semantics: duplicates are ignored, ordering is immaterial, and empty arrays are treated as absent
 * > values. This matches the multi-valued property model of JSON-LD, where an empty array states no value at all.
 *
 * The same holds for any {@link isVacuous | vacuous} value carrying no content: `{}`, `[]`, an empty dictionary, or a
 * structure holding only vacuous values, such as `{ "address": {} }` or `[{}]`. A field holding a vacuous value is
 * treated as omitted, both in a resource state and in the state a patch leaves behind.
 *
 * ## IRIs
 *
 * An {@link IRI} (Internationalized Resource Identifier) is a globally unique string identifying a resource on the web.
 * IRIs enable entity linking by referencing resources without embedding their full state. Properties mapped to `@id` in
 * the application-provided JSON-LD `@context` expect IRI values, which relate resources across systems and domains.
 *
 * > [!NOTE]
 * > Data structures require absolute IRIs; the codecs convert them to and from root-relative form on the wire.
 *
 * ## Literals
 *
 * Primitive values (`boolean`, `number`, `string`) map directly to JSON primitives. Dates, times, and other
 * structured values are represented as strings in standard formats (for example, ISO 8601). Application-level
 * `@context` objects can declare datatype coercion rules for JSON-LD processing.
 *
 * ## Dictionaries
 *
 * Multilingual content is carried by a {@link Dictionary}. Language {@link Tag | tags} follow
 * {@link https://www.rfc-editor.org/rfc/rfc5646.html RFC 5646} (for example, `en`, `de-CH`, `zh-Hans`):
 *
 * ```js
 * // single value per language
 *
 * ({
 *   "en": "Universal Widget",
 *   "fr": "Widget Universel",
 *   "de": "Universelles Widget"
 * })
 *
 * // multiple values per language
 *
 * ({
 *   "en": ["tool", "gadget", "utility"],
 *   "fr": ["outil", "gadget"]
 * })
 * ```
 *
 * Within a single dictionary, all values MUST be uniformly scalar or uniformly array. The form chosen MUST also be the
 * one the property declares, and servers reject a payload carrying the other form under any tag as malformed.
 *
 * > [!IMPORTANT]
 * > The `@none` key for non-localised values is not supported; the `und` tag marks language-neutral values.
 *
 * @see {@link https://www.w3.org/TR/json-ld11/ JSON-LD 1.1}
 * @see {@link https://datatracker.ietf.org/doc/html/rfc9110#section-9.3.1 RFC 9110 - HTTP GET Method}
 * @see {@link https://datatracker.ietf.org/doc/html/rfc9110#section-9.3.4 RFC 9110 - HTTP PUT Method}
 * @see {@link https://www.rfc-editor.org/rfc/rfc5789.html RFC 5789 - PATCH Method for HTTP}
 * @see {@link https://www.rfc-editor.org/rfc/rfc5646.html RFC 5646 - Tags for Identifying Languages}
 *
 * @module
 */

import { type Identifier, isArray, isObject, type Nullable, type Optional } from "@grafctory/core";
import type { Tag } from "@grafctory/core/language";
import {
	base as baseNamespace,
	getNamespaceIRI,
	internalize,
	type IRI,
	isIRI,
	resolve
} from "@grafctory/core/resource";
import { immutable } from "@grafctory/core/values";
import type { DecoderOpts, EncoderOpts } from "./index.js";
import { isPatch, isResource } from "./state.core.js";


export {
	isDictionary,
	isLiteral,
	isPatch,
	isReference,
	isResource,
	isVacuous,
	isValue,
	isValues
} from "./state.core.js";


/**
 * Linked data resource state.
 *
 * A field map describing the state of a resource. Each field holds a {@link Values | value set}: a single
 * {@link Value | scalar value}, a {@link Dictionary}, or an array of scalars. A property carrying no value is
 * absent from the map rather than present with an empty marker; `undefined` is admitted as the absent marker for a
 * field elided at construction time (for example, a conditionally included property) and is equivalent to omission.
 *
 * > [!NOTE]
 * > A {@link isVacuous | vacuous} nested `Resource`, such as `{}` or `{ "address": {} }`, carries no state and MUST be
 * > ignored by processors. As an element of a {@link Values} array it is dropped. Anywhere else, the field holding it
 * > is treated as omitted from the enclosing resource state, as if it had never been stated.
 *
 * @see {@link https://datatracker.ietf.org/doc/html/rfc9110#section-9.3.1 RFC 9110 - HTTP GET Method}
 * @see {@link https://datatracker.ietf.org/doc/html/rfc9110#section-9.3.4 RFC 9110 - HTTP PUT Method}
 */
export type Resource = {

	readonly [field: Identifier]: Optional<Values>

}

/**
 * Partial resource state update.
 *
 * A field map stating the changes to apply to a stored {@link Resource} state:
 *
 * - a field holding {@link Values} replaces the stored value set whole
 * - a field holding `null` deletes the stored value set
 * - a field left out, or holding `undefined`, keeps the stored value set unchanged
 *
 * Nested objects are never merged: a nested {@link Resource} or a {@link Dictionary} replaces the stored value whole.
 * The merged state is then read as a complete {@link Resource}, so a field left holding a {@link isVacuous | vacuous}
 * value, such as `[]` or `{}`, is deleted like one set to `null`, exactly as it would be in a PUT payload.
 *
 * > [!NOTE]
 * > The merge follows {@link https://www.rfc-editor.org/rfc/rfc7396.html RFC 7396 JSON Merge Patch} for top-level
 * > fields only, and patches travel as plain `application/json` rather than as `application/merge-patch+json`.
 *
 * @see {@link https://www.rfc-editor.org/rfc/rfc5789.html RFC 5789 - PATCH Method for HTTP}
 */
export type Patch = {

	readonly [field: Identifier]: Nullable<Values>

}


/**
 * Linked data value set.
 *
 * A single {@link Value} scalar, a {@link Dictionary}, or an array of {@link Value} elements.
 * Arrays follow set semantics: duplicate values are ignored, ordering is immaterial, and
 * {@link isVacuous | vacuous} arrays, such as `[]` or `[{}]`, are treated as absent values. Element types may be mixed.
 */
export type Values =
	| Value
	| Dictionary
	| readonly Value[]

/**
 * Linked data value.
 *
 * Individual scalar carried by a resource property:
 *
 * - {@link Literal} — primitive data (`boolean`, `number`, `string`)
 * - {@link Reference} — absolute IRI identifying a linked resource
 * - {@link Resource} — nested resource state
 */
export type Value =
	| Literal
	| Reference
	| Resource


/**
 * Localised text map.
 *
 * Holds the localised forms of a property value, each under the language {@link Tag | tag} it is written in. The union
 * admits two forms, which differ in the shape of the values held under each tag:
 *
 * - a single string value per tag, or
 * - an array of string values per tag
 *
 * The property a dictionary belongs to fixes which of the two forms it takes. A resource state carrying the other form
 * under any tag is rejected as malformed. Localised {@link model!Options | options} are exempt and accept either form,
 * since they are matched against stored values rather than stored as part of a state.
 *
 * > [!NOTE]
 * > - A dictionary is conceptually equivalent to an array of language-tagged strings, which idiomatic JSON
 * >   doesn't directly support
 * > - The `@none` key for non-localised values is not supported; use the `und` tag for language-neutral values
 *
 * > [!NOTE]
 * > A {@link isVacuous | vacuous} dictionary, such as `{}` or `{ "en": [] }`, carries no localised values and MUST
 * > be ignored by processors as if the owning field were omitted from the enclosing resource. An empty array standing
 * > as a tag's value carries no values either, and is ignored in the same way. Such an array is admissible only where
 * > the property holds an array of strings under each tag, and is malformed elsewhere.
 *
 * @see {@link https://www.rfc-editor.org/rfc/rfc5646.html RFC 5646 - Tags for Identifying Languages}
 * @see {@link https://iso639-3.sil.org/code/und ISO 639 und - Undetermined Language}
 */
export type Dictionary =
	| { readonly [tag: Tag]: string }
	| { readonly [tag: Tag]: readonly string[] }

/**
 * Literal value.
 *
 * Primitive data carried by a resource property, matching the primitive value types of JSON-LD.
 */
export type Literal =
	| boolean
	| number
	| string

/**
 * Resource reference.
 *
 * An absolute {@link IRI} identifying a linked resource without embedding its state. A nested {@link Resource} links to
 * a resource too, but carries the state of the linked resource inline in the payload.
 *
 * > [!WARNING]
 * > This is a type alias for documentation purposes only. It is left unbranded, as branded types break
 * > interoperability with IDEs, linters and other tools that rely on static code analysis.
 *
 * > [!NOTE]
 * > A decoded reference is always absolute. In the JSON wire format a reference MAY instead appear in relative form:
 * > decoders resolve it against a known base IRI, by default the {@link @grafctory/core!base base} namespace IRI, and
 * > encoders MAY conversely relativise absolute references against the same base, preferring the root-relative form.
 *
 * @see {@link https://www.w3.org/TR/json-ld11/#node-identifiers JSON-LD 1.1 - Node Identifiers}
 */
export type Reference =
	| IRI


////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Encodes a resource state as a JSON string.
 *
 * Serialises a {@link Resource} into a JSON string, {@link internalize | internalising} absolute IRIs against `base`.
 *
 * {@link isVacuous | Vacuous} values are never surfaced. An empty array, nested {@link Resource} or {@link Dictionary}
 * at any nesting depth causes its owning field to be omitted. An empty object standing as an array element is dropped
 * from its array, and so is an empty array standing as a tag's value in a {@link Dictionary}. Omission cascades, so a
 * field left empty once its contents are omitted is omitted in turn. A resource left with no content at all is
 * encoded as an empty JSON object, which still decodes as a valid resource state.
 *
 * @param resource The resource state to encode
 * @param options Encoding options
 * @param options.base Base IRI for internalising absolute IRIs
 * @param options.indent Indentation level for pretty-printing output
 *
 * @returns The JSON string with internalised IRIs and empty values omitted
 *
 * @throws {@link !TypeError TypeError} If `base` is not a hierarchical IRI
 *
 * @example
 *
 * ```typescript
 * encodeResource(
 *   { id: "https://example.com/products/42", name: "Widget", price: 29.99, tags: [] },
 *   { base: "https://example.com/" }
 * );
 * // → '{"id":"/products/42","name":"Widget","price":29.99}'
 * ```
 */
export function encodeResource(resource: Resource, {

	base = getNamespaceIRI(baseNamespace),
	indent

}: EncoderOpts = {}): string {

	if ( base !== getNamespaceIRI(baseNamespace) && !isIRI(base, "hierarchical") ) {
		throw new TypeError(`expected hierarchical base IRI <${base}>`);
	}

	return JSON.stringify(
		normalize(resource) ?? {},
		undefined,
		indent === true ? 2 : indent || undefined
	);


	function normalize(value: unknown): unknown {

		if ( isArray(value) ) {

			const elements = value
				.map(normalize)
				.filter(value => value !== undefined);

			return elements.length > 0 ? elements : undefined;

		} else if ( isObject(value) ) {

			const entries = Object.entries(value)
				.map(([field, value]) => [field, normalize(value)])
				.filter(([, value]) => value !== undefined);

			return entries.length > 0 ? Object.fromEntries(entries) : undefined;

		} else if ( isIRI(value, "absolute") ) {

			return internalize(base, value);

		} else {

			return value;

		}

	}

}

/**
 * Decodes a resource state from a JSON string.
 *
 * Parses a JSON string into a {@link Resource}, recursively {@link resolve | resolving} internal IRIs against the
 * provided `base`. The decoded resource is validated and deeply frozen unless `lenient` is `true`.
 *
 * @param json The JSON-serialised {@link Resource}
 * @param options Decoding options
 * @param options.base Base IRI for resolving internal IRIs
 * @param options.lenient Disables structural validation when `true`
 *
 * @returns The decoded deeply {@link immutable} resource with resolved IRIs
 *
 * @throws {@link !TypeError TypeError} If `base` is not a hierarchical IRI
 * @throws {@link !TypeError TypeError} If the decoded value fails structural validation (unless `lenient` is `true`)
 * @throws {@link !SyntaxError SyntaxError} If `json` is not valid JSON
 *
 * @example
 *
 * ```typescript
 * decodeResource(
 *   '{"id":"/products/42","name":"Widget","price":29.99}',
 *   { base: "https://example.com/" }
 * );
 * // → { id: "https://example.com/products/42", name: "Widget", price: 29.99 }
 * ```
 */
export function decodeResource(json: string, {

	base = getNamespaceIRI(baseNamespace),
	lenient

}: DecoderOpts = {}): Resource {

	if ( base !== getNamespaceIRI(baseNamespace) && !isIRI(base, "hierarchical") ) {
		throw new TypeError(`expected hierarchical base IRI <${base}>`);
	}

	const resource: unknown = JSON.parse(json, (_key, value) =>
		isIRI(value, "internal")
			? resolve(base, value)
			: value
	);

	return immutable(resource, lenient ? (_v): _v is Resource => true : isResource, "malformed resource");

}


/**
 * Encodes a patch as a JSON string.
 *
 * Serialises a {@link Patch} into a JSON string, {@link internalize | internalising} absolute IRIs against `base`.
 *
 * Unlike {@link encodeResource}, the patch is written as stated. `null` and {@link isVacuous | vacuous} values are
 * kept, since each deletes its field, and only fields holding `undefined` are left out.
 *
 * @param patch The patch to encode
 * @param options Encoding options
 * @param options.base Base IRI for internalising absolute IRIs
 * @param options.indent Indentation level for pretty-printing output
 *
 * @returns The JSON string with internalised IRIs and deletions kept
 *
 * @throws {@link !TypeError TypeError} If `base` is not a hierarchical IRI
 *
 * @example
 *
 * ```typescript
 * encodePatch(
 *   { vendor: "https://example.com/vendors/acme", description: null, tags: [] },
 *   { base: "https://example.com/" }
 * );
 * // → '{"vendor":"/vendors/acme","description":null,"tags":[]}'
 * ```
 */
export function encodePatch(patch: Patch, {

	base = getNamespaceIRI(baseNamespace),
	indent

}: EncoderOpts = {}): string {

	if ( base !== getNamespaceIRI(baseNamespace) && !isIRI(base, "hierarchical") ) {
		throw new TypeError(`expected hierarchical base IRI <${base}>`);
	}

	return JSON.stringify(
		patch,
		(_key, value) => isIRI(value, "absolute") ? internalize(base, value) : value,
		indent === true ? 2 : indent || undefined
	);

}

/**
 * Decodes a patch from a JSON string.
 *
 * Parses a JSON string into a {@link Patch}, recursively {@link resolve | resolving} internal IRIs against the
 * provided `base`. The decoded patch is validated and deeply frozen unless `lenient` is `true`.
 *
 * Validation covers the structure of the patch alone: the processor applying it validates the merged state.
 *
 * @param json The JSON-serialised {@link Patch}
 * @param options Decoding options
 * @param options.base Base IRI for resolving internal IRIs
 * @param options.lenient Disables structural validation when `true`
 *
 * @returns The decoded deeply {@link immutable} patch with resolved IRIs
 *
 * @throws {@link !TypeError TypeError} If `base` is not a hierarchical IRI
 * @throws {@link !TypeError TypeError} If the decoded value fails structural validation (unless `lenient` is `true`)
 * @throws {@link !SyntaxError SyntaxError} If `json` is not valid JSON
 *
 * @example
 *
 * ```typescript
 * decodePatch(
 *   '{"vendor":"/vendors/acme","description":null}',
 *   { base: "https://example.com/" }
 * );
 * // → { vendor: "https://example.com/vendors/acme", description: null }
 * ```
 */
export function decodePatch(json: string, {

	base = getNamespaceIRI(baseNamespace),
	lenient

}: DecoderOpts = {}): Patch {

	if ( base !== getNamespaceIRI(baseNamespace) && !isIRI(base, "hierarchical") ) {
		throw new TypeError(`expected hierarchical base IRI <${base}>`);
	}

	const patch: unknown = JSON.parse(json, (_key, value) =>
		isIRI(value, "internal")
			? resolve(base, value)
			: value
	);

	return immutable(patch, lenient ? (_v): _v is Patch => true : isPatch, "malformed patch");

}
