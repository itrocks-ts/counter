import { Mysql as MaintainedMysql } from '@itrocks/mysql-maintainer'
import { withCounters }             from './mysql-mixin'

export const Mysql = withCounters(MaintainedMysql)
