import { constructorOf }           from '@itrocks/class-type'
import { IF_EMPTY }                from '@itrocks/property-view'
import { Invisible }               from '@itrocks/property-view'
import { ReadOnly }                from '@itrocks/read-only'
import { ReflectProperty }         from '@itrocks/reflect'
import { AfterDelete }             from '@itrocks/storage-event'
import { BeforeSave }              from '@itrocks/storage-event'
import { EDIT, READ }              from '@itrocks/transformer'
import { setPropertyTransformer }  from '@itrocks/transformer'
import { Unique }                  from '@itrocks/unique'
import type { CounterDefaults }    from './counter-property'
import { setCounter }              from './counter-property'
import { incrementCounters }       from './counter-storage'
import { rewindCounters }          from './counter-storage'
import type { CounterMode }        from './numbering'
import { isCounterMode }           from './numbering'
import { numericCounterReference } from './numbering'

type CounterDecorator = <T extends object>(target: T, property: Extract<keyof T, string | symbol>) => void

export function Counter(): CounterDecorator
export function Counter(options: Partial<CounterDefaults>): CounterDecorator
export function Counter(prefix?: string, padding?: string, length?: number, mode?: CounterMode, suffix?: string)
	: CounterDecorator
export function Counter(prefix?: string, padding?: string, length?: number, suffix?: string): CounterDecorator
export function Counter(prefix?: string, padding?: string, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string, length?: number, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string, padding?: string, suffix?: string): CounterDecorator
export function Counter(prefix?: string, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string, length?: number, suffix?: string): CounterDecorator
export function Counter(length?: number, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(length?: number, suffix?: string): CounterDecorator
export function Counter(mode?: CounterMode, suffix?: string): CounterDecorator

export function Counter(...args: [Partial<CounterDefaults>] | (string | number | undefined)[]): CounterDecorator
{
	if (typeof args[0] === 'object') {
		return counterDecorator({ length: 0, mode: 'numeric', padding: '', prefix: '', suffix: '', ...args[0] })
	}
	return positionalCounter(...args as (string | number | undefined)[])
}

function counterDecorator(defaults: CounterDefaults): CounterDecorator
{
	return <T extends object>(target: T, property: Extract<keyof T, string | symbol>) => {
		if (typeof property !== 'string') {
			throw new TypeError('A counter property must have a string name')
		}
		setCounter(target, property, defaults)
		const type = constructorOf(target)

		AfterDelete(rewindCounters)(type)
		BeforeSave(incrementCounters)(type)
		Invisible<T>(EDIT, IF_EMPTY)(target, property)
		ReadOnly<T>()(target, property)
		Unique<T>()(target, property)

		setPropertyTransformer(target, property, '', READ, (value, object, name) =>
			(new ReflectProperty(object, name).type.type !== Number) ? value     :
			(value == null)                                          ? undefined :
			numericCounterReference(value)
		)
	}
}

function positionalCounter(...args: (string | number | undefined)[]): CounterDecorator
{
	const options: (string | number | undefined)[] = []
	let   slot                                     = 0
	for (const argument of args) {
		if (slot < 3) {
			// An explicit undefined can stand for the length when no later length has been supplied.
			const hasPattern = (slot === 0) && (typeof args[1] === 'string') && !isCounterMode(args[1])
				&& (typeof args[2] === 'string')
			const omittedLength = (argument === undefined) && (slot < 2) && (args.length <= slot + 3)
				&& (typeof args[1] !== 'number') && (typeof args[2] !== 'number') && !hasPattern
			if ((typeof argument === 'number') || omittedLength) {
				slot = 2
			}
			else if (isCounterMode(argument) || ((slot === 2) && (typeof argument === 'string'))) {
				slot = 3
			}
		}
		options[slot] = argument
		slot ++
	}
	const [prefix = '', padding = '', length = 0, modeOrSuffix, explicitSuffix] =
		options as [string?, string?, number?, string?, string?]

	let mode: CounterMode = 'numeric'
	let suffix            = explicitSuffix ?? ''
	if (explicitSuffix !== undefined) {
		mode = (modeOrSuffix as CounterMode | undefined) ?? 'numeric'
	}
	else if (isCounterMode(modeOrSuffix)) {
		mode = modeOrSuffix
	}
	else {
		suffix = modeOrSuffix ?? ''
	}

	return counterDecorator({ length, mode, padding, prefix, suffix })
}

export { CounterEntry }          from './counter-entry'
export { counterOf }             from './counter-property'
export type { CounterMode }      from './numbering'
export type { CounterReference } from './numbering'
export type { CounterValue }     from './numbering'
export { nextCounterValue }      from './numbering'
export { rewindCounterValue }    from './numbering'
