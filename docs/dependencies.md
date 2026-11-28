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

The framework composes `HasStorageEvents` into the data source. The usual save and delete operations run the
counter handlers automatically.

## Use outside it.rocks

Extend `HasStorageEvents` from
[`@itrocks/storage-event`](https://github.com/itrocks-ts/storage-event/blob/main/docs/dependencies.md)
in the chosen data source. Implement the storage operations for reading, searching, persisting and removing entities.
