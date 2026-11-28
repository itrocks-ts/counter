import { constructorOf }           from '@itrocks/class-type'
import { ReflectProperty }         from '@itrocks/reflect'
import { AfterDelete }             from '@itrocks/storage-event'
import { BeforeSave }              from '@itrocks/storage-event'
import { EDIT }                    from '@itrocks/transformer'
import { HTML }                    from '@itrocks/transformer'
import { IGNORE }                  from '@itrocks/transformer'
import { INPUT }                   from '@itrocks/transformer'
import { JSON }                    from '@itrocks/transformer'
import { READ }                    from '@itrocks/transformer'
import { SQL }                     from '@itrocks/transformer'
import { setPropertyTransformers } from '@itrocks/transformer'
import { Unique }                  from '@itrocks/unique'
import { setCounter }              from './counter-property'
import { incrementCounters }       from './counter-storage'
import { rewindCounters }          from './counter-storage'
import type { CounterMode }        from './numbering'
import { isCounterMode }           from './numbering'
import { numericCounterReference } from './numbering'

type CounterDecorator = <T extends object>(target: T, property: Extract<keyof T, string | symbol>) => void

export function Counter(): CounterDecorator
export function Counter(prefix?: string, padding?: string, length?: number, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string, padding?: string, length?: number,                     suffix?: string): CounterDecorator
export function Counter(prefix?: string, padding?: string,                  mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string,                   length?: number, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string, padding?: string,                                      suffix?: string): CounterDecorator
export function Counter(prefix?: string,                                    mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(prefix?: string,                   length?: number,                     suffix?: string): CounterDecorator
export function Counter(                                   length?: number, mode?: CounterMode, suffix?: string): CounterDecorator
export function Counter(                                   length?: number,                     suffix?: string): CounterDecorator
export function Counter(                                                    mode?: CounterMode, suffix?: string): CounterDecorator

export function Counter(...args: (string | number | undefined)[]): CounterDecorator
{
	const options: (string | number | undefined)[] = []
	let slot = 0
	for (const argument of args) {
		if (slot < 3) {
			// An explicit undefined can stand for the length when no later length has been supplied.
			const hasPattern = (slot === 0) && (typeof args[1] === 'string')
				&& !isCounterMode(args[1]) && (typeof args[2] === 'string')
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

	const defaults = { length, mode, padding, prefix, suffix }
	return <T extends object>(target: T, property: Extract<keyof T, string | symbol>) => {
		if (typeof property !== 'string') {
			throw new TypeError('A counter property must have a string name')
		}
		setCounter(target, property, defaults)
		const type = constructorOf(target)
		BeforeSave(incrementCounters)(type)
		AfterDelete(rewindCounters)(type)
		Unique<T>()(target, property)
		setPropertyTransformers(target, property, [
			{ format: HTML, direction: EDIT,  transformer: () => '' },
			{ format: HTML, direction: INPUT, transformer: () => IGNORE },
			{ format: JSON, direction: INPUT, transformer: () => IGNORE },
			{ format: SQL,  direction: READ,  transformer: (value: string, object, name) =>
				(new ReflectProperty(object, name).type.type !== Number)
					? value
					: (value == null)
						? undefined
						: numericCounterReference(value)
			}
		])
	}
}

export { CounterEntry }          from './counter-entry'
export { counterOf }             from './counter-property'
export type { CounterMode }      from './numbering'
export type { CounterReference } from './numbering'
export type { CounterValue }     from './numbering'
export { nextCounterValue }      from './numbering'
export { rewindCounterValue }    from './numbering'
