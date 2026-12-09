import 'dotenv/config'
import pg from 'pg'

const { Pool } = pg
const connectionString = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : undefined
connectionString?.searchParams.set('sslmode', 'verify-full')
const pool = new Pool({ connectionString: connectionString?.toString() })
const tables=['accounting_countries','accounting_movements','attendance','employees','plano_documents','reconciliation_days','reconciliation_movements','registration_bonuses','schedules','withdrawals','bonus_records']
try {
  for(const table of tables){
    const result=await pool.query(`SELECT count(*)::int AS n FROM "${table}"`)
    console.log(`${table}: ${result.rows[0].n}`)
  }
  const fk=await pool.query('SELECT count(*)::int AS n FROM reconciliation_movements m LEFT JOIN reconciliation_days d ON d.id=m.reconciliation_day_id WHERE d.id IS NULL')
  if(fk.rows[0].n) throw new Error(`Movimientos sin día relacionado: ${fk.rows[0].n}`)
  console.log('Integridad de conciliaciones: correcta')
} finally { await pool.end() }
