# Data source integration

*This documentation was written by an artificial intelligence and may contain errors or approximations.
It has not yet been fully reviewed by a human. If anything seems unclear or incomplete,
please feel free to contact the author of this package.*

`@Counter` registers `BeforeSave` and `AfterDelete` from
[`@itrocks/storage-event`](https://github.com/itrocks-ts/storage-event). It calculates the reference before saving
and uses the saved entity's identifier to record the assignment. After deletion, it uses the object's stored
values and identifier to release the assignment.

Counter allocation and rewind assume one writer at a time. A failed storage operation may leave an incomplete assignment.

## Use with it.rocks

Use a data source that dispatches storage events for the usual save and delete operations.

## Use outside it.rocks

Use the [storage event integration](https://github.com/itrocks-ts/storage-event/blob/main/docs/dependencies.md)
for the chosen data source. It must support standard storage operations for reading, saving and searching
entities and deleting assignments by identifier.

An adapter that manages its own event dispatch can call `writeCounters(source, object, write, existing?)` from
`@itrocks/counter/storage` to dispatch save events. Pass the connected entity as `existing` on updates and return
the saved entity from `write`. After deletion, dispatch `AfterDelete` with each deleted record and its identifier.
