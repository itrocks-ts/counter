import type { ObjectOrType }             from '@itrocks/class-type'
import { typeOf }                        from '@itrocks/class-type'
import type { Mysql as MaintainedMysql } from '@itrocks/mysql-maintainer'
import type { Entity }                   from '@itrocks/storage'
import type { SearchType }               from '@itrocks/storage'
import { hasStorageEvent }               from '@itrocks/storage-event'
import { runAfterDelete }                from '@itrocks/storage-event'
import { writeCounters }                 from './counter-storage'

type MysqlClass = typeof MaintainedMysql

export function withCounters<Base extends MysqlClass>(base: Base): Base
export function withCounters(base: MysqlClass): MysqlClass
{
	return class extends base
	{

		override async deleteId<T extends object>(type: ObjectOrType<T>, id: any, property: keyof Entity<T> = 'id')
		{
			const target = typeOf(type)
			if (!hasStorageEvent(target, 'afterDelete')) {
				return super.deleteId(type, id, property)
			}

			const deleted = await this.search(target, { [property]: id } as SearchType<T>)
			await super.deleteId(type, id, property)
			for (const row of deleted) {
				await runAfterDelete(this, row, row.id)
			}
		}

		override insert<T extends object>(object: T)
		{
			return writeCounters(this, object, () => super.insert(object))
		}

		override update<T extends object>(object: Entity<T>)
		{
			return writeCounters(this, object, () => super.update(object), object)
		}

	}
}
