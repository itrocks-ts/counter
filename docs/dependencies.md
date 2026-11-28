# MySQL integration

*This documentation was written by an artificial intelligence and may contain errors or approximations.
It has not yet been fully reviewed by a human. If anything seems unclear or incomplete,
please feel free to contact the author of this package.*

In an it.rocks application using the standard MySQL adapter, set this composition in `config.yaml`.
Install `@itrocks/mysql-maintainer` to use either MySQL entry point.

```yaml
compose:
  '@itrocks/mysql:Mysql': '@itrocks/counter/mysql:Mysql'
```

For an application using [tree properties](https://github.com/itrocks-ts/tree-property), use the combined adapter.

```yaml
compose:
  '@itrocks/mysql:Mysql': '@itrocks/counter/mysql-tree:Mysql'
```

The adapter inherits [automatic schema maintenance](https://github.com/itrocks-ts/mysql-maintainer).
`@Counter` registers `BeforeSave` and `AfterDelete` for its declaring class. The adapter dispatches these events
from inserts, updates and deletions. Counter allocation and rewind assume one writer at a time. Counter processing can
leave an incomplete assignment if a storage operation fails.

## Other storage engines

Use an adapter that dispatches `@itrocks/storage-event` events. The source must support `select` for looking up
references and `deleteId` for removing assignments.

Wrap each write with `writeCounters(source, object, write)` from `@itrocks/counter/storage`. Pass the entity being
updated as the fourth argument on updates. The wrapper dispatches `BeforeSave` before writing the object and runs
its completion callbacks after the adapter returns the saved entity. After deletion, dispatch `AfterDelete` with
the object's stored values and identifier so the counter can release the assignment.
