import { Mysql as TreeMysql } from '@itrocks/tree-property/mysql'
import { withCounters }       from './mysql-mixin'

export const Mysql = withCounters(TreeMysql)
