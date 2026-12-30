[![npm version](https://img.shields.io/npm/v/@itrocks/counter?logo=npm)](https://www.npmjs.org/package/@itrocks/counter)
[![npm downloads](https://img.shields.io/npm/dm/@itrocks/counter?logo=npm)](https://www.npmjs.org/package/@itrocks/counter)
[![GitHub](https://img.shields.io/github/last-commit/itrocks-ts/counter?color=2dba4e&label=commit&logo=github)](https://github.com/itrocks-ts/counter)
[![issues](https://img.shields.io/github/issues/itrocks-ts/counter)](https://github.com/itrocks-ts/counter/issues)
[![discord](https://img.shields.io/discord/1314141024020467782?color=7289da&label=discord&logo=white)](https://25.re/ditr)

# counter

Assigns sequential references to stored objects using configurable counters.

*This documentation was written by an artificial intelligence and may contain errors or approximations.
It has not yet been fully reviewed by a human. If anything seems unclear or incomplete,
please feel free to contact the author of this package.*

## Declare a counter

Mark an optional string property on a stored class. Use a
[data source that dispatches storage events](docs/dependencies.md).

```ts
import { Counter } from '@itrocks/counter'
import { Store }   from '@itrocks/store'

@Store()
export class Issue
{

	@Counter('#', '0', 8, 'alphanumeric', '-T')
	number?: string

}
```

The number is assigned when the object is first saved. An existing object with an empty number receives one when
it is next saved. Each decorated property is unique within its store.
The form omits an unassigned counter. Once assigned, the reference is displayed through
[`@ReadOnly()`](https://github.com/itrocks-ts/read-only), using the property's HTML output transformer when available.

For a sequence starting at zero, use `@Counter({ mode: 'alphanumeric', prefix: '#', start: 0 })`.
The options object accepts the same formatting fields as the positional arguments, plus `start` (0 or 1, default 1).
Alphabetic sequences always start at A. Each allocation checks the complete formatted reference against the store
and skips occupied values until it finds a free one. Imported references need no advance of the counter.

The decorator takes any of these forms. The arguments are optional.

```ts
Counter(length, mode, suffix)
Counter(length, suffix)
Counter(mode, suffix)
Counter(prefix, mode, suffix)
Counter(prefix, length, mode, suffix)
Counter(prefix, length, suffix)
Counter(prefix, padding, mode, suffix)
Counter(prefix, padding, suffix)
Counter(prefix, padding, length, mode, suffix)
Counter(prefix, padding, length, suffix)
```

A number jumps to the length. A supported mode name jumps to the mode. Other strings before these arguments
set the prefix and padding pattern in order.
Three strings without a mode name set the prefix, padding pattern and suffix.
With one argument after `length`, a supported mode sets the mode and any other string sets the suffix.
With two arguments after `length`, the second is the suffix. For example, `Counter(0, 'numeric', 'alphabetic')`
sets the numeric mode and the suffix `alphabetic`. Use `0` to mark the length when omitting other arguments
would make the overload ambiguous.

The defaults are length `0`, mode `numeric` and empty prefix, padding pattern and suffix.
The example starts with `#00001-T`.
The pattern repeats between the prefix and sequence digits until the entire reference reaches `length`.
An empty pattern disables padding. Longer references keep all their digits.

Use `@Counter()` on a `number` field for an integer reference. Number fields use numeric mode without
prefix, suffix or active padding. String fields can use any mode and formatting options.

Supported modes are `numeric` (1, 2, …, 10), `alphabetic` (A, B, …, Z, AA) and
`alphanumeric` (1, 2, …, 9, A, …, Z, 10).

`CounterEntry` is the business object stored in `counter`. It has one entry per class path and property.
Class paths follow the composition convention, for example `/app/issue:Issue`.
The entry stores the five format settings and the last unformatted value in `lastValue`. For example, a saved
reference of `#0000A-T` has a `lastValue` of `A`. Editing `lastValue` changes the starting point for the next
number. When that value is incompatible with the current mode, the next assignment starts from the highest
compatible value recoverable from the stored objects or from an empty value if none exists.

Deleting the object whose reference matches the current formatted `lastValue` restores the highest compatible
value below it recoverable from the remaining objects. If none can be recovered, `lastValue` becomes empty. Recovery
requires the current format to identify the raw value unambiguously. A format change can leave earlier
references outside that format. Existing references remain on their objects and still prevent duplicates.

`nextCounterValue(counter, isUsed, usedValues?)` uses the type of `counter.lastValue` for the returned value,
the reference and the reference lookup. Start with `0` for a number field or `''` for a string field.
`rewindCounterValue(values, mode?, before?)` returns the highest compatible value below the optional raw upper
bound in the input type, or `undefined`
when no value is available. `CounterEntry.lastValue` is stored as text in both cases.

`counterOf(target, property)` returns the decorator defaults, inherited by subclasses, or `undefined`.
`CounterMode` is the TypeScript union of the supported modes.
