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
 * Criteria Form-Encoded Format Grammar
 *
 * @see model.ts#criteria-serialisation
 */

{{
  import { NumberPattern, TagPattern } from "./model.core.js";
}}

{

  const JsonEscapes = {
    'n': '\n', 'r': '\r', 't': '\t', 'b': '\b', 'f': '\f',
    '"': '"', '/': '/', '\\': '\\'
  };

  const IdentifierPattern = /^[_$\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u;

  // marks a bare * value, kept apart from a quoted "*" string decoding to the same text

  const Wildcard = Symbol("wildcard");


  function decodeValue(str) {
    try { return decodeURIComponent(str.replace(/\+/g, " ")); }
    catch { return str; }
  }

  function parseJsonString(str) {
    return str.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (match, seq) =>
      seq.startsWith('u') ? String.fromCharCode(parseInt(seq.slice(1), 16))
        : JsonEscapes[seq] ?? seq
    );
  }

  // keyed value marker for a string value carrying a single postfix @tag suffix

  class Keyed {
    constructor(value, key) {
      this.value = value;
      this.key = key;
    }
  }

  function parseValue(str) {
    const decoded = decodeValue(str);

    // split on @ from the right: every trailing part reading as a language tag is a suffix

    const parts = decoded.split("@");
    const end = parts.findLastIndex((part, index) => index === 0 || !TagPattern.test(part)) + 1;

    const value = parseLiteral(parts.slice(0, end).join("@"));
    const tags = parts.length - end;

    if ( tags > 1 ) {
      throw new Error(`unexpected stacked language tags <${decoded}>`);
    }

    if ( tags === 1 && typeof value !== "string" ) {
      throw new Error(`unexpected language tag on non-string value <${decoded}>`);
    }

    return tags > 0 ? new Keyed(value, parts[end]) : value;
  }

  function parseLiteral(decoded) {
    return decoded.startsWith('"') && decoded.endsWith('"') ? parseJsonString(decoded.slice(1, -1))
      : decoded === "true" ? true
      : decoded === "false" ? false
      : decoded === "null" ? null
      : NumberPattern.test(decoded) ? Number(decoded)
      : decoded;
  }

  function literalValue(str) {
    const value = parseValue(str);
    if ( value === null || typeof value === "object" ) {
      throw new Error(`expected literal comparison value <${str}>`);
    }
    return value;
  }

  function stringValue(str) {
    const value = parseValue(str);
    if ( typeof value !== "string" ) {
      throw new Error(`expected string search value <${str}>`);
    }
    return value;
  }

  // always multi-valued: Options are inherently so, and form encoding cannot tell a scalar from an array

  function mergeKeyed(values) {
    return values.reduce((obj, { value, key }) => ({
      ...obj,
      [key]: key in obj ? [...obj[key], value] : [value]
    }), {});
  }

  function resolveKeyed(value) {
    if ( value instanceof Keyed ) {
      return mergeKeyed([value]);
    } else if ( Array.isArray(value) && value.length > 0 && value.every(v => v instanceof Keyed) ) {
      return mergeKeyed(value);
    } else {
      return value;
    }
  }

  function mergePairs(pairs) {
    const isOperator = ([key]) => /^[@#^~?!+<>]/.test(key);
    const isMultiValue = key => /^[?!+]/.test(key);

    const operators = pairs
      .filter(isOperator)
      .reduce((merged, [key, value]) => {
        if (key in merged && !isMultiValue(key)) {
          throw new Error(`duplicate single-valued constraint <${key}>`);
        }
        return {
          ...merged,
          [key]: isMultiValue(key) && key in merged
            ? (Array.isArray(merged[key]) ? [...merged[key], value] : [merged[key], value])
            : value
        };
      }, {});

    const grouped = pairs
      .filter(p => !isOperator(p))
      .reduce((groups, [key, value]) => ({
        ...groups,
        [key]: {
          values: value === Wildcard ? (groups[key]?.values ?? []) : [...(groups[key]?.values ?? []), value],
          hasWildcard: value === Wildcard || (groups[key]?.hasWildcard ?? false)
        }
      }), {});

    const equality = Object.fromEntries(
      Object.entries(grouped).map(([expr, { values, hasWildcard }]) => [
        "?" + expr,
        hasWildcard && values.length === 0 ? []
          : values.length === 1 ? values[0]
          : values
      ])
    );

    return Object.fromEntries(
      Object.entries({ ...operators, ...equality })
        .map(([key, value]) => [key, resolveKeyed(value)])
    );
  }

}


/// Primitives /////////////////////////////////////////////////////////////////////////////////////////////////////////

Identifier "identifier"
  = id:$[^.=<>&:!?~^@#*\[\]]+ &{ return IdentifierPattern.test(id); }

Integer "integer"
  = n:$("-"? [0-9]+) { return parseInt(n, 10); }


/// Criteria ///////////////////////////////////////////////////////////////////////////////////////////////////////////

Criteria
  = pairs:PairList { return mergePairs(pairs); }

PairList
  = first:Pair? rest:("&" @Pair?)* { return [first, ...rest].filter(p => p !== null); }

Pair
  = LtePrefixPair   // <= before < (prefix)
  / GtePrefixPair   // >= before > (prefix)
  / LtPair
  / GtPair
  / LtePostfixPair  // postfix before equality
  / GtePostfixPair
  / LikePair
  / DisjunctivePair
  / ConjunctivePair
  / FocusPair
  / SortPair
  / OffsetPair
  / LimitPair
  / EqualityPair


/// Comparisons ////////////////////////////////////////////////////////////////////////////////////////////////////////

LtPair
  = "<" expr:Expr "=" value:Value { return ["<" + expr, literalValue(value)]; }

GtPair
  = ">" expr:Expr "=" value:Value { return [">" + expr, literalValue(value)]; }

LtePrefixPair
  = "<=" expr:Expr "=" value:Value { return ["<=" + expr, literalValue(value)]; }

GtePrefixPair
  = ">=" expr:Expr "=" value:Value { return [">=" + expr, literalValue(value)]; }

LtePostfixPair
  = expr:Expr "<=" value:Value { return ["<=" + expr, literalValue(value)]; }

GtePostfixPair
  = expr:Expr ">=" value:Value { return [">=" + expr, literalValue(value)]; }


/// Matching ///////////////////////////////////////////////////////////////////////////////////////////////////////////

LikePair
  = "~" expr:Expr "=" value:Value { return ["~" + expr, stringValue(value)]; }

DisjunctivePair
  = "?" expr:Expr "=" value:Value { return ["?" + expr, parseValue(value)]; }

ConjunctivePair
  = "!" expr:Expr "=" value:Value { return ["!" + expr, parseValue(value)]; }


/// Ordering ///////////////////////////////////////////////////////////////////////////////////////////////////////////

FocusPair
  = "+" expr:Expr "=" value:Value { return ["+" + expr, parseValue(value)]; }

SortPair
  = "^" expr:Expr "=" value:Direction { return ["^" + expr, value]; }

Direction
  = "asc"  &([&] / !.) { return "asc"; }
  / "desc" &([&] / !.) { return "desc"; }
  / n:Integer &([&] / !.) { return n; }
  / $[^&]+ { error(`expected sort direction <${text()}>`) }


/// Pagination /////////////////////////////////////////////////////////////////////////////////////////////////////////

OffsetPair
  = "@=" value:Pagination { return ["@", value]; }

LimitPair
  = "#=" value:Pagination { return ["#", value]; }

Pagination
  = n:$[0-9]+ &([&] / !.) { return parseInt(n, 10); }
  / $[^&]+ { error(`expected integer pagination value <${text()}>`) }


/// Equality ///////////////////////////////////////////////////////////////////////////////////////////////////////////

EqualityPair
  = expr:Expr "=" value:Value { return [expr, value === "*" ? Wildcard : parseValue(value)]; }


/// Expressions ////////////////////////////////////////////////////////////////////////////////////////////////////////

Expr
  = $(Transform* Path?)

Transform
  = Identifier ":"

Path
  = Identifier ("." Identifier)*


/// Probe //////////////////////////////////////////////////////////////////////////////////////////////////////////////

Probe
  = ConstraintProbe
  / ProjectionProbe

ProjectionProbe
  = target:ProbeId "=" pipe:ProbeTransform* path:ProbePath? {
      return { target, pipe, path: path ?? [] };
    }

ConstraintProbe
  = op:ProbeOp pipe:ProbeTransform* path:ProbePath? {
      return { target: op, pipe, path: path ?? [] };
    }

ProbeId
  = id:$[^.=<>&:!?~^@#+\[\]]+ &{ return IdentifierPattern.test(id); } { return id; }

ProbeTransform
  = id:ProbeId ":" { return id; }

ProbePath
  = first:ProbeId rest:("." id:ProbeId { return id; })* { return [first, ...rest]; }

ProbeOp
  = "<=" / ">=" / "<" / ">" / "~" / "?" / "!" / "+" / "^" / "@" / "#"


/// Values /////////////////////////////////////////////////////////////////////////////////////////////////////////////

Value
  = $[^&]*
