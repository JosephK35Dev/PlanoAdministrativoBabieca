import { neon } from '@neondatabase/serverless'

const tables = new Set(['accounting_countries','accounting_movements','attendance','employees','plano_documents','reconciliation_days','reconciliation_movements','registration_bonuses','schedules','withdrawals','bonus_records'])
const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Error('Invalid identifier'); return `"${s}"` }

export async function queryDb(q: any, connectionString: string) {
  if (!connectionString || !tables.has(q.table)) throw new Error('Unknown table')
  const table = ident(q.table); const params: unknown[] = []
  const bind = (v: unknown) => { params.push(v); return `$${params.length}` }
  const where = (q.filters ?? []).map((f: any) => {
    const col = ident(f.column)
    if (f.op === 'in') return !f.value.length ? 'FALSE' : `${col} = ANY(${bind(f.value)})`
    const ops: Record<string,string> = { eq:'=', neq:'<>', gte:'>=', lte:'<=', lt:'<' }
    if (!ops[f.op]) throw new Error('Invalid filter')
    return `${col} ${ops[f.op]} ${bind(f.value)}`
  })
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
  const returning = ` RETURNING ${q.columns === '*' ? '*' : q.columns.split(',').map((s:string)=>ident(s.trim())).join(',')}`
  let sql: string
  if (q.action === 'insert') {
    const rows = (Array.isArray(q.values) ? q.values : [q.values]).map((row: any) => {
      // Supabase generated UUID primary keys automatically. These two Neon
      // tables need to preserve that behavior for new days and movements.
      if ((q.table === 'reconciliation_days' || q.table === 'reconciliation_movements') && row.id == null) {
        return { ...row, id: crypto.randomUUID() }
      }
      return row
    })
    if (!rows.length) return { data: [], error: null }
    const columns = [...new Set<string>(rows.flatMap((r:any)=>Object.keys(r)))]; const names=columns.map(ident).join(',')
    const tuples=rows.map((r:any)=>`(${columns.map((c:string)=>bind(r[c] ?? null)).join(',')})`).join(',')
    sql=`INSERT INTO ${table} (${names}) VALUES ${tuples}${returning}`
  } else if (q.action === 'update') {
    const sets=Object.entries(q.values ?? {}).map(([k,v])=>`${ident(k)}=${bind(v)}`).join(',')
    sql=`UPDATE ${table} SET ${sets}${clause}${returning}`
  } else if (q.action === 'delete') sql=`DELETE FROM ${table}${clause}${returning}`
  else {
    const cols=q.columns==='*'?'*':q.columns.split(',').map((s:string)=>ident(s.trim())).join(',')
    const order=(q.orders??[]).map((o:any)=>`${ident(o.column)} ${o.ascending?'ASC':'DESC'}`).join(',')
    sql=`SELECT ${cols} FROM ${table}${clause}${order?` ORDER BY ${order}`:''}${q.limit?` LIMIT ${Number(q.limit)}`:''}`
  }
  const rows = await neon(connectionString).query(sql, params as any[])
  const data = q.one ? rows[0] ?? null : rows
  return { data, error: null }
}
