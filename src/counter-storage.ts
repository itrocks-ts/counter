import { appDir }                  from '@itrocks/app-dir'
import { fileOf }                  from '@itrocks/class-file'
import { baseType }                from '@itrocks/class-type'
import type { Type }               from '@itrocks/class-type'
import { typeOf }                  from '@itrocks/class-type'
import type { DataSource }         from '@itrocks/storage'
import type { Entity }             from '@itrocks/storage'
import { Limit }                   from '@itrocks/storage'
import type { SearchType }         from '@itrocks/storage'
import type { AfterDeleteContext } from '@itrocks/storage-event'
import type { BeforeSaveContext }  from '@itrocks/storage-event'
import { storeOf }                 from '@itrocks/store'
import { relative }                from 'node:path'
import { sep }                     from 'node:path'
import { CounterEntry }            from './counter-entry'
import { counterProperties }       from './counter-property'
import { assertNumericCounter }    from './numbering'
import { formatReference }         from './numbering'
import { isCounterMode }           from './numbering'
import { nextRawCounterValue }     from './numbering'
import { numericCounterReference } from './numbering'
import { rawCounterValue }         from './numbering'
import { rewindCounterValue }      from './numbering'

function classPathOf(type: Type)
{
	const file = fileOf(type)
	if (!file) {
		throw new TypeError('A counter property requires a class with a known file path')
	}
	const path = relative(appDir, file).split(sep).join('/').replace(/\.[cm]?[jt]s$/, '')

	return `/${path}:${baseType(type).name}`
}

export async function incrementCounters<T extends object>(object: T, context: BeforeSaveContext)
{
	const { existing, source } = context
	const type                 = typeOf(object)
	if (!storeOf(type)) {
		throw new TypeError('A counter property requires a stored class')
	}
	const classPath = classPathOf(type)
	const stored    = existing && await source.read(type, existing.id)
	if (existing && !stored) return

	for (const { defaults, name, numeric } of counterProperties(type)) {
		const current = stored?.[name]
		if (current || ((defaults.start === 0) && (current === 0))) {
			Object.assign(object, { [name]: current })
			continue
		}

		const { start, ...format } = defaults
		const target               = { classPath, property: name }
		const record               = await source.searchOne(CounterEntry, target, new Limit(1))
		const entry                = record ?? Object.assign(new CounterEntry(), format, target)
		if (numeric) {
			assertNumericCounter(entry)
		}

		const referenceOf = (value: string) => numeric ? numericCounterReference(value) : value
		const next        = await nextRawCounterValue(
			entry,
			async reference => Boolean(await source.searchOne(
				type, { [name]: referenceOf(reference) } as SearchType<T>, new Limit(1)
			)),
			() => usedCounterValues(source, type, name, entry),
			start
		)

		if (record) {
			await saveCounterValue(source, record, next.lastValue)
		}
		else {
			await source.save(Object.assign(entry, { lastValue: next.lastValue }))
		}
		Object.assign(object, { [name]: referenceOf(next.reference) })
	}
}

export async function rewindCounters<T extends object>(object: T, context: AfterDeleteContext)
{
	const { id, source } = context
	if (id === undefined) return
	const type      = typeOf(object)
	const classPath = classPathOf(type)
	for (const { name } of counterProperties(type)) {
		const reference: unknown = object[name]
		if ((typeof reference !== 'number') && ((typeof reference !== 'string') || !reference)) continue
		const entry = await source.searchOne(CounterEntry, { classPath, property: name }, new Limit(1))
		if (!entry?.lastValue || !isCounterMode(entry.mode))               continue
		if (String(reference) !== formatReference(entry.lastValue, entry)) continue

		const values   = await usedCounterValues(source, type, name, entry)
		const previous = rewindCounterValue(values, entry.mode, entry.lastValue)
		await saveCounterValue(source, entry, previous ?? '')
	}
}

function saveCounterValue(source: DataSource, entry: Entity<CounterEntry>, lastValue: string)
{
	const change = Object.assign(Object.create(CounterEntry.prototype) as CounterEntry, { lastValue })
	return source.save(source.connectObject(change, entry.id))
}

async function usedCounterValues<T extends object>(
	source: DataSource, type: Type<T>, name: keyof T, entry: CounterEntry
)
{
	const values: string[] = []
	for (const object of await source.search(type)) {
		const value: unknown = object[name]
		if ((typeof value !== 'number') && ((typeof value !== 'string') || !value)) continue

		const raw = rawCounterValue(value, entry)
		if (raw !== undefined) {
			values.push(raw)
		}
	}

	return values
}
