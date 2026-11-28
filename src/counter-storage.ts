import { appDir }                  from '@itrocks/app-dir'
import { fileOf }                  from '@itrocks/class-file'
import { baseType }                from '@itrocks/class-type'
import type { Type }               from '@itrocks/class-type'
import { typeOf }                  from '@itrocks/class-type'
import type { DataSource }         from '@itrocks/storage'
import type { Entity }             from '@itrocks/storage'
import type { Identifier }         from '@itrocks/storage'
import { Limit }                   from '@itrocks/storage'
import type { SearchType }         from '@itrocks/storage'
import { Sort }                    from '@itrocks/storage'
import type { AfterDeleteContext } from '@itrocks/storage-event'
import type { BeforeSaveContext }  from '@itrocks/storage-event'
import { saveWithEvents }          from '@itrocks/storage-event'
import { storeOf }                 from '@itrocks/store'
import { relative }                from 'node:path'
import { sep }                     from 'node:path'
import { CounterAssignment }       from './counter-assignment'
import { CounterEntry }            from './counter-entry'
import { counterProperties }       from './counter-property'
import { assertNumericCounter }    from './numbering'
import type { CounterReference }   from './numbering'
import type { CounterValue }       from './numbering'
import { nextRawCounterValue }     from './numbering'
import { numericCounterReference } from './numbering'
import { rawCounterValue }         from './numbering'
import { rewindCounterValue }      from './numbering'

type CounterDeleteSource   = CounterStorage & Pick<DataSource, 'deleteId'>
export type CounterStorage = Pick<DataSource, 'connectObject' | 'read' | 'save' | 'search' | 'searchOne' | 'select'>

function classPathOf(type: Type)
{
	const file = fileOf(type)
	if (!file) {
		throw new TypeError('A counter property requires a class with a known file path')
	}
	const path = relative(appDir, file).split(sep).join('/').replace(/\.[cm]?[jt]s$/, '')

	return `/${path}:${baseType(type).name}`
}

export async function incrementCounters<T extends object>(object: T, context: BeforeSaveContext<CounterStorage>)
{
	const { afterSave, existing, source } = context
	const type = typeOf(object)
	if (!storeOf(type)) {
		throw new TypeError('A counter property requires a stored class')
	}
	const classPath = classPathOf(type)
	const stored    = existing && await source.read(type, existing.id)
	if (existing && !stored) return

	for (const { defaults, name, numeric } of counterProperties(type)) {
		const current = stored?.[name]
		if (current) {
			Object.assign(object, { [name]: current })
			continue
		}

		const target = { classPath, property: name }
		const record = await source.searchOne(CounterEntry, target, new Limit(1))
		const entry  = record ?? Object.assign(new CounterEntry(), defaults, target)
		if (numeric) {
			assertNumericCounter(entry)
		}

		const referenceOf = (value: string) => numeric ? numericCounterReference(value) : value
		const next        = await nextRawCounterValue(
			entry,
			async reference => (await referenceOwner(source, type, name, referenceOf(reference))) !== undefined,
			async () => {
				if (!record) {
					return []
				}
				const { tracked, untracked } = await usedCounterValues(source, type, name, record)

				return [...tracked, ...untracked]
			}
		)

		if (record) {
			await saveCounterValue(source, record, next.lastValue)
		}
		const assigned = record ?? await source.save(Object.assign(entry, { lastValue: next.lastValue }))
		Object.assign(object, { [name]: referenceOf(next.reference) })
		afterSave(saved => keepAssignment(source, assigned, next, saved.id))
	}
}

async function keepAssignment(
	source: CounterStorage, entry: Entity<CounterEntry>, value: CounterValue, ownerId: Identifier
)
{
	await source.save(Object.assign(new CounterAssignment(), {
		counterKey: String(entry.id),
		lastValue:  value.lastValue,
		ownerKey:   String(ownerId)
	}))
}

async function referenceOwner<T extends object>(
	source: CounterStorage, type: Type<T>, name: keyof T, reference: CounterReference
)
{
	const { rows } = await source.select(type, ['id'], { [name]: reference } as SearchType<T>, new Limit(1))
	return rows[0]?.rootId
}

export async function rewindCounters<T extends object>(object: T, context: AfterDeleteContext<CounterDeleteSource>)
{
	const { id, source } = context
	if (id === undefined) return
	const type      = typeOf(object)
	const classPath = classPathOf(type)
	const ownerKey  = String(id)
	for (const { name } of counterProperties(type)) {
		const reference: unknown = object[name]
		if ((typeof reference !== 'number') && ((typeof reference !== 'string') || !reference)) continue
		const entry = await source.searchOne(CounterEntry, { classPath, property: name }, new Limit(1))
		if (!entry) continue

		const counterKey = String(entry.id)
		const assignment = await source.searchOne(CounterAssignment, { counterKey, ownerKey }, new Limit(1))
		const raw        = assignment ? assignment.lastValue : rawCounterValue(reference, entry)
		if (assignment) {
			await source.deleteId(CounterAssignment, assignment.id)
		}
		if ((raw !== entry.lastValue) && (assignment || (reference !== entry.lastValue))) continue

		const { tracked, untracked } = await usedCounterValues(source, type, name, entry)
		await saveCounterValue(source, entry, tracked[0] ?? rewindCounterValue(untracked) ?? '')
	}
}

function saveCounterValue(source: CounterStorage, entry: Entity<CounterEntry>, lastValue: string)
{
	const change = Object.assign(Object.create(CounterEntry.prototype) as CounterEntry, { lastValue })
	return source.save(source.connectObject(change, entry.id))
}

async function usedCounterValues<T extends object>(
	source: CounterStorage, type: Type<T>, name: keyof T, entry: Entity<CounterEntry>
)
{
	const references = new Map<string, CounterReference>()
	for (const { cells: [cell], rootId } of (await source.select(type, [String(name)])).rows) {
		if (
			(cell.kind !== 'value')
			|| ((typeof cell.value !== 'number') && ((typeof cell.value !== 'string') || !cell.value))
		) {
			continue
		}

		references.set(String(rootId), cell.value)
	}
	const assignments = await source.search(CounterAssignment, { counterKey: String(entry.id) }, new Sort(['-id']))
	const tracked     = assignments.flatMap(({ lastValue, ownerKey }) => references.delete(ownerKey) ? [lastValue] : [])
	const untracked   = [...references.values()].flatMap(reference => {
		const raw = rawCounterValue(reference, entry)
		return raw ? [raw] : []
	})

	return { tracked, untracked }
}

export function writeCounters<T extends object>(
	source: CounterStorage, object: T, write: () => Promise<Entity<T>>, existing?: Entity<T>
): Promise<Entity<T>>
{
	return saveWithEvents(source, object, write, { existing })
}
