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
 * Type guards for resource state types.
 *
 * Runtime validators for the state types declared in the `state` module, plus a check for values carrying no content.
 * The `state` module re-exports them all, and consumers import them from there.
 *
 * @module
 */

import {
	type Identifier,
	isArray,
	isIdentifier,
	isNullable,
	isObject,
	isOptional,
	isScalar,
	isString,
	isUnion
} from "@grafctory/core";
import { isTag } from "@grafctory/core/language";
import { isIRI } from "@grafctory/core/resource";
import type { Dictionary, Literal, Patch, Reference, Resource, Value, Values } from "./state.js";

/**
 * Checks if a value is a {@link Resource}.
 *
 * @param value The value to check
 *
 * @returns True if `value` is a plain object whose keys are all {@link Identifier | identifiers} and whose entries are
 * all valid {@link Values} sets, `undefined` included as the marker of an omitted field; false otherwise
 */
export function isResource(value: unknown): value is Resource {
	return isObject(value, (v, k) => isIdentifier(k) && isValues(v));
}


/**
 * Checks if a value is a {@link Patch}.
 *
 * Checks the structure of the patch alone. A patch that passes may still yield a merged state the data model rejects,
 * and validating that state is left to the server holding the stored resource state.
 *
 * @param value The value to check
 *
 * @returns True if `value` is a plain object whose keys are all {@link Identifier | identifiers} and whose entries
 * are all either `null`, marking a deletion, or valid {@link Values} sets, marking a replacement; false otherwise
 */
export function isPatch(value: unknown): value is Patch {
	return isObject(value, (v, k) => isIdentifier(k) && isNullable(v, isValues));
}


/**
 * Checks if a value is a {@link Values} set.
 *
 * @param value The value to check
 *
 * @returns True if `value` is the absent marker `undefined`, a single {@link Value} scalar, a {@link Dictionary}, or an
 * array of {@link Value} elements, mixed element types included; false otherwise
 */
export function isValues(value: unknown): value is Values {
	return isOptional(value, values => isUnion(values, [
		isValue,
		isDictionary,
		v => isArray(v, isValue)
	]));
}

/**
 * Checks if a value is a {@link Value}.
 *
 * @param value The value to check
 *
 * @returns True if `value` is a {@link Literal}, a {@link Reference}, or a nested {@link Resource}; false otherwise
 */
export function isValue(value: unknown): value is Value {
	return isUnion(value, [
		isLiteral,
		isReference,
		isResource
	]);
}


/**
 * Checks if a value is a {@link Dictionary}.
 *
 * @param value The value to check
 *
 * @returns True if `value` is a plain object keyed by language tags whose values are either all strings or all arrays
 * of strings, with the empty object and empty arrays both admitted; false otherwise
 */
export function isDictionary(value: unknown): value is Dictionary {
	return isObject(value, (v, k) => isTag(k) && isString(v))
		|| isObject(value, (v, k) => isTag(k) && isArray(v, isString));
}


/**
 * Checks if a value is a {@link Literal}.
 *
 * @param value The value to check
 *
 * @returns True if `value` is a `boolean`, a `number`, or a `string`; false otherwise
 */
export function isLiteral(value: unknown): value is Literal {
	return isScalar(value);
}

/**
 * Checks if a value is a {@link Reference}.
 *
 * @param value The value to check
 *
 * @returns True if `value` is an absolute IRI; false otherwise
 */
export function isReference(value: unknown): value is Reference {
	return isIRI(value, "absolute");
}


/**
 * Checks if a value is vacuous.
 *
 * A vacuous value carries no content, whatever its nesting: `{}`, `[]`, `{ address: {} }` and `[{}]` all qualify. A
 * field holding a vacuous value is equivalent to an omitted field, in a resource state and in a patched one alike.
 *
 * @param value The value to check
 *
 * @returns True if `value` is `undefined`, or an array or plain object holding only vacuous values; false otherwise
 */
export function isVacuous(value: unknown): boolean {
	return value === undefined
		|| isArray(value, isVacuous)
		|| isObject(value, isVacuous);
}
