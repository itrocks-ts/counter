import { Representative }   from '@itrocks/class-view'
import { MaxLength }        from '@itrocks/length'
import { Store }            from '@itrocks/store'
import { Unique }           from '@itrocks/unique'

@Representative('counterKey', 'lastValue')
@Store('counter_assignment')
export class CounterAssignment
{

	@MaxLength(20)
	@Unique('owner')
	counterKey = ''

	lastValue = ''

	@MaxLength(20)
	@Unique('owner')
	ownerKey = ''

}
