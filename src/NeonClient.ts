type Filter = { column: string; op: string; value: unknown }
type QueryState = { table: string; action: string; values?: unknown; columns: string; filters: Filter[]; orders: { column: string; ascending: boolean }[]; limit?: number; one?: boolean }
type Row = Record<string, any>

class NeonQuery<T = Row[]> implements PromiseLike<{ data: T; error: any }> {
  private q: QueryState
  constructor(table: string) { this.q = { table, action: 'select', columns: '*', filters: [], orders: [] } }
  select(columns = '*') { this.q.columns = columns; return this }
  insert(values: unknown) { this.q.action = 'insert'; this.q.values = values; return this }
  update(values: unknown) { this.q.action = 'update'; this.q.values = values; return this }
  delete() { this.q.action = 'delete'; return this }
  eq(column: string, value: unknown) { this.q.filters.push({ column, op: 'eq', value }); return this }
  neq(column: string, value: unknown) { this.q.filters.push({ column, op: 'neq', value }); return this }
  gte(column: string, value: unknown) { this.q.filters.push({ column, op: 'gte', value }); return this }
  lte(column: string, value: unknown) { this.q.filters.push({ column, op: 'lte', value }); return this }
  lt(column: string, value: unknown) { this.q.filters.push({ column, op: 'lt', value }); return this }
  in(column: string, value: unknown[]) { this.q.filters.push({ column, op: 'in', value }); return this }
  order(column: string, options?: { ascending?: boolean }) { this.q.orders.push({ column, ascending: options?.ascending !== false }); return this }
  limit(limit: number) { this.q.limit = limit; return this }
  single(): NeonQuery<Row> { this.q.one = true; return this as unknown as NeonQuery<Row> }
  maybeSingle(): NeonQuery<Row> { this.q.one = true; return this as unknown as NeonQuery<Row> }
  then<TResult1 = { data: T; error: any }, TResult2 = never>(resolve?: ((value: { data: T; error: any }) => TResult1 | PromiseLike<TResult1>) | null, reject?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null) {
    return fetch('/api/db', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(this.q), credentials: 'same-origin' })
      .then(async r => { const result = await r.json(); return r.ok ? result : { data: null, error: result.error ?? new Error('Error de base de datos') } })
      .then(resolve, reject)
  }
}

export const neon = { from: (table: string) => new NeonQuery(table) }
