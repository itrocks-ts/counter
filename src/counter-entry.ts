import { Representative }   from '@itrocks/class-view'
import { MaxLength }        from '@itrocks/length'
import { DisplayOrder }     from '@itrocks/property-view'
import { Store }            from '@itrocks/store'
import { Unique }           from '@itrocks/unique'
import { MaxValue }         from '@itrocks/value'
import { maxCounterLength } from './numbering'

@DisplayOrder('classPath', 'property', 'prefix', 'padding', 'length', 'mode', 'suffix', 'lastValue')
@Representative('classPath', 'property')
@Store('counter')
export class CounterEntry
{

	@Unique('target')
	classPath = ''

	lastValue = ''

	@MaxValue(maxCounterLength)
	length = 0

	@MaxLength(12)
	mode = 'numeric'

	padding = ''

	prefix = ''

	@Unique('target')
	property = ''

	suffix = ''

}
