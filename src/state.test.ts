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

import { base, getNamespaceIRI } from "@grafctory/core/resource";
import { describe, expect, it } from "vitest";
import {
	isDictionary,
	isLiteral,
	isPatch,
	isReference,
	isResource,
	isVacuous,
	isValue,
	isValues
} from "./state.core.js";
import * as State from "./state.js";
import { decodePatch, decodeResource, encodePatch, encodeResource, type Patch, type Resource } from "./state.js";


const sharedRejections: ReadonlyArray<readonly [string, unknown]> = [
	["Date instance", new Date()],
	["Map instance", new Map()],
	["null-prototype object", Object.create(null)],
	["arrow function", () => {}],
	["symbol", Symbol("x")],
	["bigint", BigInt(42)],
	["NaN", Number.NaN],
	["positive Infinity", Number.POSITIVE_INFINITY],
	["negative Infinity", Number.NEGATIVE_INFINITY]
];

const wireResource: Resource = {
	id: "/products/42",
	vendor: {
		id: "/vendors/acme",
		name: "Acme Corp"
	},
	categories: ["/categories/electronics", "/categories/home"]
};


describe("public surface", () => {

	it("should expose exactly the guards and codecs", async () => {
		expect(Object.keys(State).sort()).toEqual([
			"decodePatch",
			"decodeResource",
			"encodePatch",
			"encodeResource",
			"isDictionary",
			"isLiteral",
			"isPatch",
			"isReference",
			"isResource",
			"isVacuous",
			"isValue",
			"isValues"
		]);
	});

	it("should re-export the core guards by identity", async () => {
		expect(State.isResource).toBe(isResource);
		expect(State.isPatch).toBe(isPatch);
		expect(State.isValues).toBe(isValues);
		expect(State.isValue).toBe(isValue);
		expect(State.isDictionary).toBe(isDictionary);
		expect(State.isLiteral).toBe(isLiteral);
		expect(State.isReference).toBe(isReference);
		expect(State.isVacuous).toBe(isVacuous);
	});

});

describe("isResource", () => {

	it("should accept empty object", async () => {
		expect(isResource({})).toBe(true);
	});

	it("should accept object with primitive properties", async () => {
		expect(isResource({ id: "/test", name: "Test", count: 42, active: true })).toBe(true);
	});

	it("should accept object with nested resource", async () => {
		expect(isResource({ id: "/test", nested: { id: "/nested" } })).toBe(true);
	});

	it("should accept object with array values", async () => {
		expect(isResource({ tags: ["a", "b", "c"] })).toBe(true);
	});

	it("should accept object with single-valued Dictionary", async () => {
		expect(isResource({ name: { en: "Hello", de: "Hallo" } })).toBe(true);
	});

	it("should accept object with multi-valued Dictionary", async () => {
		expect(isResource({ tags: { en: ["hello", "hi"], de: ["hallo"] } })).toBe(true);
	});

	it("should accept object with anonymous nested resource", async () => {
		expect(isResource({ data: { key1: "value1", key2: 42 } })).toBe(true);
	});

	it("should reject null", async () => {
		expect(isResource(null)).toBe(false);
	});

	it("should reject primitives", async () => {
		expect(isResource("string")).toBe(false);
		expect(isResource(42)).toBe(false);
		expect(isResource(true)).toBe(false);
	});

	it("should reject arrays", async () => {
		expect(isResource([])).toBe(false);
		expect(isResource([{ id: "/test" }])).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isResource(value)).toBe(false);
	});

	describe("arbitrary JSON hardening", () => {

		it("should reject further non-plain objects", async () => {
			expect(isResource(/regex/)).toBe(false);
			expect(isResource(new Set())).toBe(false);
			expect(isResource(new Error("boom"))).toBe(false);

			class Custom {id = "/x";}

			expect(isResource(new Custom())).toBe(false);
		});

		it("should reject named functions", async () => {
			expect(isResource(function named() {})).toBe(false);
		});

		it("should reject keys that are not ECMAScript identifiers", async () => {
			expect(isResource({ "foo-bar": "x" })).toBe(false);
			expect(isResource({ "foo.bar": "x" })).toBe(false);
			expect(isResource({ "@id": "x" })).toBe(false);
			expect(isResource({ "@type": "x" })).toBe(false);
			expect(isResource({ "@context": "x" })).toBe(false);
			expect(isResource({ "ns:prop": "x" })).toBe(false);
			expect(isResource({ "123": "x" })).toBe(false);
			expect(isResource({ "": "x" })).toBe(false);
		});

		it("should accept undefined entry values", async () => {
			expect(isResource({ x: undefined })).toBe(true);
			expect(isResource({ id: "/test", name: undefined })).toBe(true);
		});

		it("should reject values that are function, symbol, or bigint", async () => {
			expect(isResource({ x: () => {} })).toBe(false);
			expect(isResource({ x: Symbol("s") })).toBe(false);
			expect(isResource({ x: BigInt(1) })).toBe(false);
		});

		it("should reject non-finite numbers as values", async () => {
			expect(isResource({ x: Number.NaN })).toBe(false);
			expect(isResource({ x: Number.POSITIVE_INFINITY })).toBe(false);
			expect(isResource({ x: Number.NEGATIVE_INFINITY })).toBe(false);
		});

		it("should reject non-plain objects nested as values", async () => {
			expect(isResource({ when: new Date() })).toBe(false);
			expect(isResource({ pattern: /regex/ })).toBe(false);
			expect(isResource({ items: new Map() })).toBe(false);
		});

		it("should reject invalid structures nested inside arrays", async () => {
			expect(isResource({ xs: [null] })).toBe(false);
			expect(isResource({ xs: [undefined] })).toBe(false);
			expect(isResource({ xs: [[1, 2]] })).toBe(false);
			expect(isResource({ xs: [{ "bad-key": 1 }] })).toBe(false);
			expect(isResource({ xs: [new Date()] })).toBe(false);
		});

		it("should reject invalid structures nested inside resources", async () => {
			expect(isResource({ outer: { "bad-key": 1 } })).toBe(false);
			expect(isResource({ outer: { inner: { "bad-key": 1 } } })).toBe(false);
			expect(isResource({ outer: { inner: new Date() } })).toBe(false);
		});

		it("should accept deeply nested valid resources", async () => {
			expect(isResource({ a: { b: { c: { d: "leaf" } } } })).toBe(true);
		});

		it("should accept JSON.parse output of a valid resource", async () => {
			const json = JSON.stringify({
				id: "/products/42",
				name: "Widget",
				price: 29.99,
				available: true,
				tags: ["a", "b"],
				label: { en: "Widget", de: "Gerät" },
				vendor: { id: "/vendors/acme", name: "Acme" }
			});

			expect(isResource(JSON.parse(json))).toBe(true);
		});

	});

});

describe("isPatch", () => {

	it("should accept empty object", async () => {
		expect(isPatch({})).toBe(true);
	});

	it("should accept fields holding value sets", async () => {
		expect(isPatch({
			name: "Widget",
			price: 39.99,
			vendor: { id: "https://example.com/vendors/acme", name: "Acme Corp" },
			label: { en: "Widget", de: "Gerät" },
			tags: ["gadget", "premium"]
		})).toBe(true);
	});

	it("should accept fields holding null deletions", async () => {
		expect(isPatch({ description: null, price: 39.99 })).toBe(true);
	});

	it("should accept fields holding vacuous values", async () => {
		expect(isPatch({ tags: [], vendor: {}, label: {} })).toBe(true);
	});

	it("should accept fields holding undefined", async () => {
		expect(isPatch({ name: undefined })).toBe(true);
	});

	it("should reject null", async () => {
		expect(isPatch(null)).toBe(false);
	});

	it("should reject primitives", async () => {
		expect(isPatch("string")).toBe(false);
		expect(isPatch(42)).toBe(false);
		expect(isPatch(true)).toBe(false);
	});

	it("should reject arrays", async () => {
		expect(isPatch([])).toBe(false);
		expect(isPatch([{ name: null }])).toBe(false);
	});

	it("should reject non-identifier keys", async () => {
		expect(isPatch({ "not an identifier": null })).toBe(false);
	});

	it("should reject null nested in a value set", async () => {
		expect(isPatch({ tags: ["gadget", null] })).toBe(false);
		expect(isPatch({ vendor: { name: null } })).toBe(false);
		expect(isPatch({ label: { en: null } })).toBe(false);
	});

	it("should reject fields holding malformed value sets", async () => {
		expect(isPatch({ when: new Date() })).toBe(false);
		expect(isPatch({ price: Number.NaN })).toBe(false);
		expect(isPatch({ tags: [["gadget"]] })).toBe(false);
		expect(isPatch({ vendor: { "ns:name": "Acme Corp" } })).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isPatch(value)).toBe(false);
	});

});

describe("isValues", () => {

	it("should accept scalar values", async () => {
		expect(isValues(true)).toBe(true);
		expect(isValues(42)).toBe(true);
		expect(isValues("hello")).toBe(true);
		expect(isValues("/resource")).toBe(true);
		expect(isValues({ id: "/test", name: "Test" })).toBe(true);
	});

	it("should accept single-valued Dictionary", async () => {
		expect(isValues({ en: "Hello", de: "Hallo" })).toBe(true);
	});

	it("should accept multi-valued Dictionary", async () => {
		expect(isValues({ en: ["hello", "hi"], de: ["hallo"] })).toBe(true);
	});

	it("should accept array of values", async () => {
		expect(isValues([true, false])).toBe(true);
		expect(isValues(["a", "b", "c"])).toBe(true);
		expect(isValues([1, 2, 3])).toBe(true);
		expect(isValues([{ id: "/a" }, { id: "/b" }])).toBe(true);
	});

	it("should accept mixed-type array", async () => {
		expect(isValues([1, "a"])).toBe(true);
		expect(isValues(["a", { id: "/b" }])).toBe(true);
		expect(isValues([true, 42, "tag", { id: "/x" }])).toBe(true);
	});

	it("should accept empty array", async () => {
		expect(isValues([])).toBe(true);
	});

	it("should reject null", async () => {
		expect(isValues(null)).toBe(false);
	});

	it("should accept undefined", async () => {
		expect(isValues(undefined)).toBe(true);
	});

	it("should reject array with null elements", async () => {
		expect(isValues([null])).toBe(false);
		expect(isValues([1, null, 2])).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isValues(value)).toBe(false);
	});

	describe("arbitrary JSON hardening", () => {

		it("should reject arrays containing non-finite numbers", async () => {
			expect(isValues([1, Number.NaN])).toBe(false);
			expect(isValues([Number.POSITIVE_INFINITY])).toBe(false);
		});

		it("should reject arrays containing non-plain objects", async () => {
			expect(isValues([new Date()])).toBe(false);
			expect(isValues([/regex/])).toBe(false);
		});

		it("should reject arrays containing undefined", async () => {
			expect(isValues([undefined])).toBe(false);
			expect(isValues([1, undefined, 2])).toBe(false);
		});

		it("should reject arrays of arrays", async () => {
			expect(isValues([[1, 2]])).toBe(false);
			expect(isValues([["a"], ["b"]])).toBe(false);
		});

		it("should reject objects with non-identifier, non-tag keys", async () => {
			expect(isValues({ "ns:prop": "x" })).toBe(false);
			expect(isValues({ "foo bar": "x" })).toBe(false);
			expect(isValues({ "123": "x" })).toBe(false);
		});

	});

});

describe("isValue", () => {

	it("should accept literals", async () => {
		expect(isValue(true)).toBe(true);
		expect(isValue(42)).toBe(true);
		expect(isValue("string")).toBe(true);
	});

	it("should accept reference", async () => {
		expect(isValue("/resource")).toBe(true);
	});

	it("should accept resource", async () => {
		expect(isValue({ id: "/test", name: "Test" })).toBe(true);
	});

	it("should reject null", async () => {
		expect(isValue(null)).toBe(false);
	});

	it("should reject undefined", async () => {
		expect(isValue(undefined)).toBe(false);
	});

	it("should reject arrays", async () => {
		expect(isValue([])).toBe(false);
		expect(isValue(["a", "b"])).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isValue(value)).toBe(false);
	});

	describe("arbitrary JSON hardening", () => {

		it("should reject further non-plain objects", async () => {
			expect(isValue(/regex/)).toBe(false);
		});

	});

});

describe("isDictionary", () => {

	it("should accept single-valued language map", async () => {
		expect(isDictionary({ en: "Hello" })).toBe(true);
		expect(isDictionary({ en: "Hello", de: "Hallo", fr: "Bonjour" })).toBe(true);
	});

	it("should accept multi-valued language map", async () => {
		expect(isDictionary({ en: ["Hello", "Hi"] })).toBe(true);
		expect(isDictionary({ en: ["Hello"], de: ["Hallo", "Guten Tag"] })).toBe(true);
	});

	it("should accept empty arrays", async () => {
		expect(isDictionary({ en: [] })).toBe(true);
	});

	it("should accept empty object", async () => {
		expect(isDictionary({})).toBe(true);
	});

	it("should accept the und and zxx neutral tags", async () => {
		// §4.3: language-neutral content uses und / zxx, never the @none key
		expect(isDictionary({ und: "Acme" })).toBe(true);
		expect(isDictionary({ zxx: "SKU-12345" })).toBe(true);
	});

	it("should reject plain string shorthand", async () => {
		expect(isDictionary("hello")).toBe(false);
		expect(isDictionary("")).toBe(false);
	});

	it("should reject plain string array shorthand", async () => {
		expect(isDictionary(["a", "b"])).toBe(false);
		expect(isDictionary([])).toBe(false);
	});

	it("should reject mixed scalar/array content", async () => {
		expect(isDictionary({ en: "hello", fr: ["bonjour"] })).toBe(false);
		expect(isDictionary({ en: ["hello"], fr: "bonjour" })).toBe(false);
	});

	it("should reject invalid language tags", async () => {
		expect(isDictionary({ invalid_tag: "value" })).toBe(false);
		expect(isDictionary({ "123": "value" })).toBe(false);
		expect(isDictionary({ invalid_tag: ["value"] })).toBe(false);
	});

	it("should reject the @none key", async () => {
		// §4.3: the @none key MUST NOT be used
		expect(isDictionary({ "@none": "value" })).toBe(false);
	});

	it("should reject non-string values", async () => {
		expect(isDictionary({ en: 42 })).toBe(false);
		expect(isDictionary({ en: null })).toBe(false);
	});

	it("should reject non-string array elements", async () => {
		expect(isDictionary({ en: [42] })).toBe(false);
		expect(isDictionary({ en: [null] })).toBe(false);
	});

	it("should reject non-string/non-array primitives", async () => {
		expect(isDictionary(42)).toBe(false);
		expect(isDictionary(null)).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isDictionary(value)).toBe(false);
	});

	describe("arbitrary JSON hardening", () => {

		it("should reject arrays with non-string elements", async () => {
			expect(isDictionary([1, 2])).toBe(false);
			expect(isDictionary(["a", 1])).toBe(false);
			expect(isDictionary([undefined])).toBe(false);
			expect(isDictionary([null])).toBe(false);
		});

		it("should reject language maps with non-finite number values", async () => {
			expect(isDictionary({ en: Number.NaN })).toBe(false);
		});

	});

});

describe("isLiteral", () => {

	it.each<[string, unknown]>([
		["boolean", true],
		["integer", 42],
		["decimal", -1.5],
		["string", "Acme"],
		["empty string", ""],
		["IRI string", "https://example.com/products/42"]
	])("should accept %s", async (_, value) => {
		expect(isLiteral(value)).toBe(true);
	});

	it.each<[string, unknown]>([
		["undefined", undefined],
		["null", null],
		["array", ["Acme"]],
		["object", { en: "Acme" }]
	])("should reject %s", async (_, value) => {
		expect(isLiteral(value)).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isLiteral(value)).toBe(false);
	});

});

describe("isReference", () => {

	it("should accept absolute IRIs", async () => {
		expect(isReference("https://example.com/products/42")).toBe(true);
		expect(isReference("urn:isbn:0451450523")).toBe(true);
	});

	it.each<[string, unknown]>([
		["root-relative IRI", "/products/42"],
		["relative IRI", "products/42"],
		["empty string", ""],
		["plain text", "Acme"],
		["number", 42],
		["null", null],
		["undefined", undefined],
		["object", { id: "https://example.com/products/42" }]
	])("should reject %s", async (_, value) => {
		expect(isReference(value)).toBe(false);
	});

	it.each(sharedRejections)("should reject %s", async (_label, value) => {
		expect(isReference(value)).toBe(false);
	});

});

describe("isVacuous", () => {

	it("should accept undefined", async () => {
		expect(isVacuous(undefined)).toBe(true);
	});

	it("should accept empty structures", async () => {
		expect(isVacuous({})).toBe(true);
		expect(isVacuous([])).toBe(true);
	});

	it("should accept structures holding only vacuous members", async () => {
		expect(isVacuous({ address: undefined })).toBe(true);
		expect(isVacuous([undefined])).toBe(true);
		expect(isVacuous({ address: {} })).toBe(true);
		expect(isVacuous([{}])).toBe(true);
		expect(isVacuous({ label: { en: [] } })).toBe(true);
		expect(isVacuous({ items: [{ address: {} }, []] })).toBe(true);
	});

	it("should reject scalars", async () => {
		expect(isVacuous("")).toBe(false);
		expect(isVacuous(0)).toBe(false);
		expect(isVacuous(false)).toBe(false);
		expect(isVacuous("/products/42")).toBe(false);
	});

	it("should reject null", async () => {
		expect(isVacuous(null)).toBe(false);
	});

	it("should reject structures holding any non-vacuous member", async () => {
		expect(isVacuous({ name: "Acme" })).toBe(false);
		expect(isVacuous([0])).toBe(false);
		expect(isVacuous({ address: {}, name: "Acme" })).toBe(false);
		expect(isVacuous([{}, { name: "Acme" }])).toBe(false);
		expect(isVacuous({ label: { en: ["Acme"] } })).toBe(false);
		expect(isVacuous({ items: [{ address: { city: "Rome" } }] })).toBe(false);
	});

	it("should reject structures holding null", async () => {
		expect(isVacuous({ address: null })).toBe(false);
		expect(isVacuous([null])).toBe(false);
	});

});

describe("encodeResource", () => {

	describe("base option", () => {

		it("should reject relative IRI base", async () => {
			const resource: Resource = { id: "/products/42" };

			expect(() => encodeResource(resource, { base: "/relative/path" })).toThrow(TypeError);
		});

		it("should accept path-absolute IRI base", async () => {
			const resource: Resource = { id: "base:/products/42" };

			expect(encodeResource(resource, { base: getNamespaceIRI(base) }))
				.toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should internalize absolute IRI to root-relative", async () => {
			const resource: Resource = { id: "https://example.com/products/42" };

			expect(encodeResource(resource, { base: "https://example.com/" }))
				.toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should preserve absolute IRI with different origin", async () => {
			const resource: Resource = { id: "https://other.com/products/42" };

			expect(encodeResource(resource, { base: "https://example.com/" }))
				.toBe(JSON.stringify({ id: "https://other.com/products/42" }));
		});

		it("should preserve root-relative IRI", async () => {
			const resource: Resource = { id: "/products/42" };

			expect(encodeResource(resource, { base: "https://example.com/" }))
				.toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should preserve non-root-relative IRIs and other strings", async () => {
			const resource: Resource = {
				relative: "../products/42",
				plain: "Widget",
				nested: { name: "Acme Corp", path: "vendors/acme" }
			};

			expect(encodeResource(resource, { base: "https://example.com/" }))
				.toBe(JSON.stringify({
					relative: "../products/42",
					plain: "Widget",
					nested: { name: "Acme Corp", path: "vendors/acme" }
				}));
		});

		it("should internalize IRIs recursively in nested structures", async () => {
			const resource: Resource = {
				id: "https://example.com/products/42",
				vendor: {
					id: "https://example.com/vendors/acme",
					name: "Acme Corp"
				},
				categories: ["https://example.com/categories/electronics", "https://example.com/categories/home"]
			};

			expect(encodeResource(resource, { base: "https://example.com/" }))
				.toBe(JSON.stringify(wireResource));
		});

	});

	describe("indent option", () => {

		it.each<readonly [boolean | number | undefined, number | undefined]>([
			[undefined, undefined],
			[true, 2],
			[4, 4],
			[false, undefined],
			[0, undefined],
			[-1, undefined]
		])("should map indent %s to %s spaces", async (indent, spaces) => {
			const resource: Resource = { id: "/products/42", name: "Widget" };

			expect(encodeResource(resource, { indent }))
				.toBe(JSON.stringify(resource, null, spaces));
		});

	});

	it("should use base namespace when base option is omitted", async () => {
		const resource: Resource = { id: "base:/products/42" };

		expect(encodeResource(resource))
			.toBe(JSON.stringify({ id: "/products/42" }));
	});

	it("should encode empty resource", async () => {
		const resource: Resource = {};

		expect(encodeResource(resource)).toBe(JSON.stringify(resource));
	});

	it("should encode resource with primitive properties", async () => {
		const resource: Resource = {
			id: "base:/products/42",
			name: "Widget",
			price: 29.99,
			available: true
		};

		expect(encodeResource(resource)).toBe(JSON.stringify({
			id: "/products/42",
			name: "Widget",
			price: 29.99,
			available: true
		}));
	});

	it("should encode resource with nested resource", async () => {
		const resource: Resource = {
			id: "/products/42",
			vendor: {
				id: "/vendors/acme",
				name: "Acme Corp"
			}
		};

		expect(encodeResource(resource)).toBe(JSON.stringify(resource));
	});

	it("should encode resource with array values", async () => {
		const resource: Resource = {
			id: "/products/42",
			categories: ["/categories/electronics", "/categories/home"]
		};

		expect(encodeResource(resource)).toBe(JSON.stringify(resource));
	});

	it("should encode resource with localised text map", async () => {
		const resource: Resource = {
			id: "/products/42",
			name: {
				en: "Widget",
				de: "Gerät"
			}
		};

		expect(encodeResource(resource)).toBe(JSON.stringify(resource));
	});

	describe("empty values", () => {

		it("should omit fields holding an empty array", async () => {
			const resource: Resource = { id: "/products/42", categories: [] };

			expect(encodeResource(resource)).toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should omit fields holding an empty nested resource", async () => {
			const resource: Resource = { id: "/products/42", vendor: {} };

			expect(encodeResource(resource)).toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should omit fields holding an empty dictionary", async () => {
			const resource: Resource = { id: "/products/42", name: {} };

			expect(encodeResource(resource)).toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should drop empty objects appearing as array elements", async () => {
			const resource: Resource = { categories: [{}, "/categories/home", {}] };

			expect(encodeResource(resource)).toBe(JSON.stringify({ categories: ["/categories/home"] }));
		});

		it("should omit fields whose array holds nothing but empty objects", async () => {
			const resource: Resource = { id: "/products/42", categories: [{}, {}] };

			expect(encodeResource(resource)).toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should omit fields emptied by pruning their own contents", async () => {
			const resource: Resource = { id: "/products/42", vendor: { address: { lines: [] } } };

			expect(encodeResource(resource)).toBe(JSON.stringify({ id: "/products/42" }));
		});

		it("should prune inside nested resources and array elements", async () => {
			const resource: Resource = {
				vendor: { name: "Acme Corp", aliases: [] },
				offers: [{ price: 29.99, tags: [] }]
			};

			expect(encodeResource(resource)).toBe(JSON.stringify({
				vendor: { name: "Acme Corp" },
				offers: [{ price: 29.99 }]
			}));
		});

		it("should drop dictionary tags holding an empty array", async () => {
			const resource: Resource = { name: { en: ["Widget"], de: [] } };

			expect(encodeResource(resource)).toBe(JSON.stringify({ name: { en: ["Widget"] } }));
		});

		it("should preserve falsy literals", async () => {
			const resource: Resource = { count: 0, available: false, note: "" };

			expect(encodeResource(resource)).toBe(JSON.stringify(resource));
		});

		it("should encode a resource pruned to nothing as an empty document", async () => {
			const resource: Resource = { vendor: {}, categories: [] };

			expect(encodeResource(resource)).toBe(JSON.stringify({}));
		});

	});

});

describe("decodeResource", () => {

	describe("base option", () => {

		it("should reject relative IRI base", async () => {
			const json = JSON.stringify({ id: "/products/42" });

			expect(() => decodeResource(json, { base: "/relative/path" })).toThrow(TypeError);
		});

		it("should accept path-absolute IRI base", async () => {
			const json = JSON.stringify({ id: "/products/42" });

			expect(decodeResource(json, { base: getNamespaceIRI(base) }))
				.toEqual({ id: "base:/products/42" });
		});

		it("should resolve root-relative IRI to absolute", async () => {
			const json = JSON.stringify({ id: "/products/42" });

			expect(decodeResource(json, { base: "https://example.com/" }))
				.toEqual({ id: "https://example.com/products/42" });
		});

		it("should preserve absolute IRI", async () => {
			const json = JSON.stringify({ id: "https://other.com/products/42" });

			expect(decodeResource(json, { base: "https://example.com/" }))
				.toEqual({ id: "https://other.com/products/42" });
		});

		it("should preserve non-root-relative IRIs and other strings", async () => {
			const json = JSON.stringify({
				relative: "../products/42",
				plain: "Widget",
				nested: { name: "Acme Corp", path: "vendors/acme" }
			});

			expect(decodeResource(json, { base: "https://example.com/" }))
				.toEqual({
					relative: "../products/42",
					plain: "Widget",
					nested: { name: "Acme Corp", path: "vendors/acme" }
				});
		});

		it("should resolve IRIs recursively in nested structures", async () => {
			const json = JSON.stringify(wireResource);

			expect(decodeResource(json, { base: "https://example.com/" }))
				.toEqual({
					id: "https://example.com/products/42",
					vendor: {
						id: "https://example.com/vendors/acme",
						name: "Acme Corp"
					},
					categories: ["https://example.com/categories/electronics", "https://example.com/categories/home"]
				});
		});

	});

	it("should use base namespace when base option is omitted", async () => {
		const json = JSON.stringify({ id: "/products/42" });

		expect(decodeResource(json))
			.toEqual({ id: "base:/products/42" });
	});

	it("should decode empty resource", async () => {
		const resource: Resource = {};

		expect(decodeResource(JSON.stringify(resource))).toEqual(resource);
	});

	it("should decode resource with primitive properties", async () => {
		const json = JSON.stringify({
			id: "/products/42",
			name: "Widget",
			price: 29.99,
			available: true
		});

		expect(decodeResource(json)).toEqual({
			id: "base:/products/42",
			name: "Widget",
			price: 29.99,
			available: true
		});
	});

	it("should decode resource with nested resource", async () => {
		const json = JSON.stringify({
			id: "/products/42",
			vendor: {
				id: "/vendors/acme",
				name: "Acme Corp"
			}
		});

		expect(decodeResource(json)).toEqual({
			id: "base:/products/42",
			vendor: {
				id: "base:/vendors/acme",
				name: "Acme Corp"
			}
		});
	});

	it("should deeply freeze the decoded resource", async () => {
		const decoded = decodeResource(JSON.stringify({
			id: "/products/42",
			vendor: { id: "/vendors/acme", name: "Acme Corp" }
		}));

		expect(Object.isFrozen(decoded)).toBe(true);
		expect(Object.isFrozen(decoded.vendor)).toBe(true);
	});

	it("should roundtrip with encodeResource", async () => {
		const resource: Resource = {
			id: "base:/products/42",
			name: "Widget",
			price: 29.99
		};

		expect(decodeResource(encodeResource(resource))).toEqual(resource);
	});

	it("should roundtrip from decode through encode", async () => {
		const json = JSON.stringify({ id: "/products/42", name: "Widget", price: 29.99 });

		expect(encodeResource(decodeResource(json))).toBe(json);
	});

	it("should throw on invalid JSON", async () => {
		expect(() => decodeResource("not valid json")).toThrow(SyntaxError);
	});

	describe("lenient option", () => {

		it("should throw on structurally invalid input by default", async () => {
			expect(() => decodeResource(JSON.stringify([1, 2, 3]))).toThrow(TypeError);
		});

		it("should return structurally invalid input when lenient", async () => {
			expect(decodeResource(JSON.stringify([1, 2, 3]), { lenient: true }))
				.toEqual([1, 2, 3]);
		});

		it("should still throw on syntax errors when lenient", async () => {
			expect(() => decodeResource("not valid json", { lenient: true })).toThrow(SyntaxError);
		});

	});

});

describe("encodePatch", () => {

	describe("base option", () => {

		it("should reject relative IRI base", async () => {
			const patch: Patch = { vendor: "/vendors/acme" };

			expect(() => encodePatch(patch, { base: "/relative/path" })).toThrow(TypeError);
		});

		it("should accept path-absolute IRI base", async () => {
			const patch: Patch = { vendor: "base:/vendors/acme" };

			expect(encodePatch(patch, { base: getNamespaceIRI(base) }))
				.toBe(JSON.stringify({ vendor: "/vendors/acme" }));
		});

		it("should internalize absolute IRI to root-relative", async () => {
			const patch: Patch = { vendor: "https://example.com/vendors/acme" };

			expect(encodePatch(patch, { base: "https://example.com/" }))
				.toBe(JSON.stringify({ vendor: "/vendors/acme" }));
		});

		it("should preserve absolute IRI with different origin", async () => {
			const patch: Patch = { vendor: "https://other.com/vendors/acme" };

			expect(encodePatch(patch, { base: "https://example.com/" }))
				.toBe(JSON.stringify({ vendor: "https://other.com/vendors/acme" }));
		});

		it("should preserve relative IRIs and other strings", async () => {
			const patch: Patch = {
				vendor: "/vendors/acme",
				relative: "../products/42",
				plain: "Widget"
			};

			expect(encodePatch(patch, { base: "https://example.com/" }))
				.toBe(JSON.stringify(patch));
		});

		it("should internalize IRIs recursively in nested structures", async () => {
			const patch: Patch = {
				vendor: {
					id: "https://example.com/vendors/acme",
					name: "Acme Corp"
				},
				categories: ["https://example.com/categories/electronics", "https://example.com/categories/home"]
			};

			expect(encodePatch(patch, { base: "https://example.com/" }))
				.toBe(JSON.stringify({
					vendor: wireResource.vendor,
					categories: wireResource.categories
				}));
		});

	});

	describe("indent option", () => {

		it.each<readonly [boolean | number | undefined, number | undefined]>([
			[undefined, undefined],
			[true, 2],
			[4, 4],
			[false, undefined],
			[0, undefined],
			[-1, undefined]
		])("should map indent %s to %s spaces", async (indent, spaces) => {
			const patch: Patch = { name: "Widget", description: null };

			expect(encodePatch(patch, { indent }))
				.toBe(JSON.stringify(patch, null, spaces));
		});

	});

	it("should use base namespace when base option is omitted", async () => {
		const patch: Patch = { vendor: "base:/vendors/acme" };

		expect(encodePatch(patch))
			.toBe(JSON.stringify({ vendor: "/vendors/acme" }));
	});

	it("should encode empty patch", async () => {
		expect(encodePatch({})).toBe(JSON.stringify({}));
	});

	describe("deletions", () => {

		it("should keep fields holding null", async () => {
			const patch: Patch = { description: null, price: 39.99 };

			expect(encodePatch(patch)).toBe(JSON.stringify(patch));
		});

		it("should keep fields holding vacuous values", async () => {
			const patch: Patch = { categories: [], vendor: {}, name: {} };

			expect(encodePatch(patch)).toBe(JSON.stringify(patch));
		});

		it("should keep vacuous values nested in a replacement", async () => {
			const patch: Patch = { vendor: { name: "Acme Corp", aliases: [] } };

			expect(encodePatch(patch)).toBe(JSON.stringify(patch));
		});

		it("should omit fields holding undefined", async () => {
			const patch: Patch = { name: undefined, price: 39.99 };

			expect(encodePatch(patch)).toBe(JSON.stringify({ price: 39.99 }));
		});

	});

});

describe("decodePatch", () => {

	describe("base option", () => {

		it("should reject relative IRI base", async () => {
			const json = JSON.stringify({ vendor: "/vendors/acme" });

			expect(() => decodePatch(json, { base: "/relative/path" })).toThrow(TypeError);
		});

		it("should accept path-absolute IRI base", async () => {
			const json = JSON.stringify({ vendor: "/vendors/acme" });

			expect(decodePatch(json, { base: getNamespaceIRI(base) }))
				.toEqual({ vendor: "base:/vendors/acme" });
		});

		it("should resolve root-relative IRI to absolute", async () => {
			const json = JSON.stringify({ vendor: "/vendors/acme" });

			expect(decodePatch(json, { base: "https://example.com/" }))
				.toEqual({ vendor: "https://example.com/vendors/acme" });
		});

		it("should preserve absolute IRI", async () => {
			const json = JSON.stringify({ vendor: "https://other.com/vendors/acme" });

			expect(decodePatch(json, { base: "https://example.com/" }))
				.toEqual({ vendor: "https://other.com/vendors/acme" });
		});

		it("should preserve non-root-relative IRIs and other strings", async () => {
			const json = JSON.stringify({ relative: "../products/42", plain: "Widget" });

			expect(decodePatch(json, { base: "https://example.com/" }))
				.toEqual({ relative: "../products/42", plain: "Widget" });
		});

		it("should resolve IRIs recursively in nested structures", async () => {
			const json = JSON.stringify({ vendor: wireResource.vendor, categories: wireResource.categories });

			expect(decodePatch(json, { base: "https://example.com/" }))
				.toEqual({
					vendor: {
						id: "https://example.com/vendors/acme",
						name: "Acme Corp"
					},
					categories: ["https://example.com/categories/electronics", "https://example.com/categories/home"]
				});
		});

	});

	it("should use base namespace when base option is omitted", async () => {
		const json = JSON.stringify({ vendor: "/vendors/acme" });

		expect(decodePatch(json)).toEqual({ vendor: "base:/vendors/acme" });
	});

	it("should decode empty patch", async () => {
		expect(decodePatch(JSON.stringify({}))).toEqual({});
	});

	it("should keep null and vacuous deletions", async () => {
		const json = JSON.stringify({ description: null, categories: [], vendor: {}, price: 39.99 });

		expect(decodePatch(json)).toEqual({ description: null, categories: [], vendor: {}, price: 39.99 });
	});

	it("should deeply freeze the decoded patch", async () => {
		const decoded = decodePatch(JSON.stringify({ vendor: { id: "/vendors/acme", name: "Acme Corp" } }));

		expect(Object.isFrozen(decoded)).toBe(true);
		expect(Object.isFrozen(decoded.vendor)).toBe(true);
	});

	it("should roundtrip from decode through encode", async () => {
		const json = JSON.stringify({ name: "Widget", description: null, categories: [] });

		expect(encodePatch(decodePatch(json))).toBe(json);
	});

	it("should throw on invalid JSON", async () => {
		expect(() => decodePatch("not valid json")).toThrow(SyntaxError);
	});

	describe("lenient option", () => {

		it("should throw on structurally invalid input by default", async () => {
			expect(() => decodePatch(JSON.stringify({ tags: ["gadget", null] }))).toThrow(TypeError);
		});

		it("should return structurally invalid input when lenient", async () => {
			expect(decodePatch(JSON.stringify({ tags: ["gadget", null] }), { lenient: true }))
				.toEqual({ tags: ["gadget", null] });
		});

		it("should still throw on syntax errors when lenient", async () => {
			expect(() => decodePatch("not valid json", { lenient: true })).toThrow(SyntaxError);
		});

	});

});
