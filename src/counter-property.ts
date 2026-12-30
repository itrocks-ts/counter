import type { ObjectOrType } from '@itrocks/class-type'
import { decorate }          from '@itrocks/decorator/property'
import { decoratorOf }       from '@itrocks/decorator/property'
import { ReflectClass }      from '@itrocks/reflect'
import type { CounterMode }  from './numbering'

export interface CounterDefaults
{
	length:  number
	mode:    CounterMode
	padding: string
	prefix:  string
	start?:  0 | 1
	suffix:  string
}

interface CounterProperty<T extends object>
{
	defaults: CounterDefaults
	name:     keyof T & string
	numeric:  boolean
}

const counter = Symbol('counter')

export function counterOf<T extends object>(target: ObjectOrType<T>, property: keyof T)
{
	return decoratorOf<CounterDefaults | undefined, T>(target, property, counter)
}

export function counterProperties<T extends object>(type: ObjectOrType<T>): CounterProperty<T>[]
{
	return new ReflectClass(type).properties.flatMap(property => {
		const { name } = property
		const defaults = counterOf(type, name)
		if ((typeof name !== 'string') || !defaults) return []
		const valueType = property.type.type
		if ((valueType !== Number) && (valueType !== String)) {
			throw new TypeError('A counter property must be a number or a string')
		}

		return [{ defaults, name, numeric: valueType === Number }]
	})
}

export function setCounter<T extends object>(
	target: T, property: Extract<keyof T, string | symbol>, defaults: CounterDefaults
)
{
	decorate<T>(counter, defaults)(target, property)
}
