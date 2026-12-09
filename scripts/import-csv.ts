import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import pg from 'pg'
import { parse } from 'csv-parse/sync'

const { Pool } = pg
const connectionString = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : undefined
connectionString?.searchParams.set('sslmode', 'verify-full')
const pool = new Pool({ connectionString: connectionString?.toString() })
const mappings = [
  ['accounting_countries','accounting_countries_rows.csv'],['accounting_movements','accounting_movements_rows.csv'],['attendance','attendance_rows.csv'],['employees','employees_rows.csv'],['plano_documents','plano_documents_rows.csv'],['reconciliation_days','reconciliation_days_rows.csv'],['reconciliation_movements','reconciliation_movements_rows.csv'],['registration_bonuses','registration_bonuses_rows.csv'],['schedules','schedules_rows.csv'],['withdrawals','withdrawals_rows.csv'],
] as const
const ident = (s: string) => `"${s.replaceAll('"','""')}"`

try {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(await readFile(new URL('../migrations/001_initial_schema.sql', import.meta.url), 'utf8'))
    for (const [table, file] of mappings) {
      const count = Number((await client.query(`SELECT count(*) FROM ${ident(table)}`)).rows[0].count)
      if (count) throw new Error(`La tabla ${table} ya contiene ${count} filas; se cancela para evitar sobrescribirla.`)
      const records: Record<string,string>[] = parse(await readFile(path.resolve('csv',file)), { columns:true, skip_empty_lines:true, bom:true, max_record_size:20_000_000 })
      if (!records.length) continue
      const columns = Object.keys(records[0]!)
      for (let start=0; start<records.length; start+=100) {
        const batch=records.slice(start,start+100); const values: unknown[]=[]
        const tuples=batch.map(row=>`(${columns.map(c=>{ const v=row[c] ?? ''; values.push(v===''?null:v); return `$${values.length}` }).join(',')})`).join(',')
        await client.query(`INSERT INTO ${ident(table)} (${columns.map(ident).join(',')}) VALUES ${tuples}`,values)
      }
      const actual=Number((await client.query(`SELECT count(*) FROM ${ident(table)}`)).rows[0].count)
      if(actual!==records.length) throw new Error(`Conteo incorrecto en ${table}`)
      console.log(`${table}: ${actual} filas`)
    }
    const orphan = await client.query('SELECT count(*)::int AS n FROM reconciliation_movements m LEFT JOIN reconciliation_days d ON d.id=m.reconciliation_day_id WHERE d.id IS NULL')
    if(orphan.rows[0].n) throw new Error(`Hay ${orphan.rows[0].n} movimientos sin día de conciliación`)
    await client.query('COMMIT')
    console.log('bonus_records: creada vacía (0 filas)')
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
} finally { await pool.end() }
