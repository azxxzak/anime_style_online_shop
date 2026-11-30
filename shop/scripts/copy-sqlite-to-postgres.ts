/**
 * Локал SQLite (shop.db)-ийн өгөгдлийг production Postgres руу хуулна. ID, холбоосууд яг хэвээрээ үлдэнэ.
 * Зургийн файлуудыг (media/) Vercel Blob эсвэл S3/R2 bucket руу хуулж болно.
 *
 * Эхлээд Postgres дээр migration ажиллуулсан байх ёстой (pnpm migrate), хүснэгтүүд хоосон байна.
 *
 *   TARGET_DATABASE_URL=postgres://... pnpm copy-to-postgres            # бараа, ангилал, зураг, тохиргоо, ажилтан
 *   TARGET_DATABASE_URL=postgres://... pnpm copy-to-postgres --with-orders   # + захиалга, хэрэглэгчид
 *   S3_BUCKET=... S3_ENDPOINT=... S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... pnpm copy-to-postgres --media-only
 *   BLOB_READ_WRITE_TOKEN=... pnpm copy-to-postgres --media-only            # Vercel Blob
 *
 * Нэвтрэлтийн session, admin-ий тохиргоо (preferences), түгжээ зэргийг хуулахгүй.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { put } from '@vercel/blob'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import pg from 'pg'

const args = new Set(process.argv.slice(2))
const withOrders = args.has('--with-orders')
const mediaOnly = args.has('--media-only')
const sqlitePath = path.resolve(process.env.SQLITE_PATH || 'shop.db')
const mediaDir = path.resolve(process.env.MEDIA_DIR || 'media')

const SKIP = [/^payload_/, /_sessions$/]
const ORDER_TABLES = /^(orders|orders_.+|customers|customers_.+)$/

type Col = { name: string; type: string }

async function copyTables() {
  const target = process.env.TARGET_DATABASE_URL
  if (!target || !/^postgres(ql)?:\/\//.test(target)) {
    throw new Error('TARGET_DATABASE_URL=postgres://... тохируулна уу')
  }
  const src = new DatabaseSync(sqlitePath, { readOnly: true })
  const db = new pg.Client({ connectionString: target })
  await db.connect()
  try {
    const { rows: tableRows } = await db.query<{ table_name: string }>(
      `select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`,
    )
    const tables = tableRows
      .map((r) => r.table_name)
      .filter((t) => !SKIP.some((re) => re.test(t)))
      .filter((t) => withOrders || !ORDER_TABLES.test(t))

    if (!tables.length) throw new Error('Postgres дээр хүснэгт алга. Эхлээд pnpm migrate ажиллуулна уу')

    // Хоосон биш хүснэгт байвал давхардуулахгүйн тулд зогсоно
    for (const t of tables) {
      const { rows } = await db.query(`select 1 from "${t}" limit 1`)
      if (rows.length) throw new Error(`Postgres-ийн "${t}" хүснэгт хоосон биш. Шинэ (хоосон) өгөгдлийн сан руу хуулна уу`)
    }

    // Гадаад түлхүүрийн дарааллаар (эцэг хүснэгт эхэнд)
    const { rows: fks } = await db.query<{ child: string; col: string; parent: string }>(`
      select tc.table_name as child, kcu.column_name as col, ccu.table_name as parent
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name
      join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
      where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'`)
    const order: string[] = []
    const pending = new Set(tables)
    while (pending.size) {
      const ready = [...pending].filter((t) =>
        fks.every((f) => f.child !== t || f.parent === t || !pending.has(f.parent)),
      )
      if (!ready.length) throw new Error(`Хүснэгтүүдийн хамаарал тойрогтой: ${[...pending].join(', ')}`)
      for (const t of ready) {
        order.push(t)
        pending.delete(t)
      }
    }

    await db.query('begin')
    const selfRefs: { table: string; col: string; rows: { id: unknown; value: unknown }[] }[] = []
    for (const table of order) {
      const srcCols = new Set(
        (src.prepare(`pragma table_info("${table}")`).all() as { name: string }[]).map((c) => c.name),
      )
      if (!srcCols.size) {
        console.log(`  ${table}: SQLite-д байхгүй, алгаслаа`)
        continue
      }
      const { rows: colRows } = await db.query<{ column_name: string; data_type: string }>(
        `select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1`,
        [table],
      )
      const cols: Col[] = colRows
        .filter((c) => srcCols.has(c.column_name))
        .map((c) => ({ name: c.column_name, type: c.data_type }))
      const selfCols = fks.filter((f) => f.child === table && f.parent === table).map((f) => f.col)

      const rows = src.prepare(`select * from "${table}"`).all() as Record<string, unknown>[]
      const names = cols.map((c) => `"${c.name}"`).join(', ')
      const params = cols.map((_, i) => `$${i + 1}`).join(', ')
      const sql = `insert into "${table}" (${names}) values (${params})`
      for (const row of rows) {
        const values = cols.map((c) => {
          const v = row[c.name]
          if (v === null || v === undefined) return null
          if (selfCols.includes(c.name)) return null // эцэг мөр хараахан ороогүй байж болно, дараа нь шинэчилнэ
          if (c.type === 'boolean') return Boolean(v)
          return v
        })
        await db.query(sql, values)
        for (const col of selfCols) {
          if (row[col] != null) {
            let ref = selfRefs.find((s) => s.table === table && s.col === col)
            if (!ref) selfRefs.push((ref = { table, col, rows: [] }))
            ref.rows.push({ id: row.id, value: row[col] })
          }
        }
      }
      // Тоон id-тай хүснэгтийн дарааллыг (serial) хамгийн их id-ийн дараагаас үргэлжлүүлнэ
      const { rows: seq } = await db.query<{ s: string | null }>(
        `select pg_get_serial_sequence($1, 'id') as s`,
        [`"${table}"`],
      )
      if (seq[0]?.s) {
        await db.query(`select setval($1, coalesce((select max(id) from "${table}"), 0) + 1, false)`, [seq[0].s])
      }
      console.log(`  ${table}: ${rows.length}`)
    }
    for (const ref of selfRefs) {
      for (const r of ref.rows) {
        await db.query(`update "${ref.table}" set "${ref.col}" = $1 where id = $2`, [r.value, r.id])
      }
    }
    await db.query('commit')
    console.log('Өгөгдөл хуулагдлаа.')
  } catch (err) {
    await db.query('rollback').catch(() => {})
    throw err
  } finally {
    await db.end()
    src.close()
  }
}

type MediaRow = { filename: string; mime_type: string | null }

function mediaRows(): MediaRow[] {
  const src = new DatabaseSync(sqlitePath, { readOnly: true })
  const rows = src.prepare('select filename, mime_type from media where filename is not null').all() as MediaRow[]
  src.close()
  return rows
}

// Файл бүрийг уншиж upload хийнэ. Түлхүүр нь файлын нэр (Payload-ийн хадгалалтын plugin-ууд ингэж хайдаг)
async function uploadAll(where: string, upload: (key: string, body: Buffer, type?: string) => Promise<unknown>) {
  const files = mediaRows()
  let ok = 0
  for (const f of files) {
    const key = path.basename(f.filename)
    let body: Buffer
    try {
      body = await readFile(path.join(mediaDir, key))
    } catch {
      console.warn(`  алга: ${path.join(mediaDir, key)}`)
      continue
    }
    await upload(key, body, f.mime_type ?? undefined)
    ok++
  }
  console.log(`Зураг: ${ok}/${files.length} файл ${where} руу хуулагдлаа.`)
}

async function copyMedia() {
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN
  if (blobToken) {
    // Payload-ийн vercelBlobStorage-ийн анхдагч тохиргоотой ижил: public, санамсаргүй дагавар нэмэхгүй
    await uploadAll('Vercel Blob', (key, body, contentType) =>
      put(key, body, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType, token: blobToken }),
    )
    return
  }
  const bucket = process.env.S3_BUCKET
  if (!bucket) {
    console.log('BLOB_READ_WRITE_TOKEN, S3_BUCKET аль нь ч алга тул зургийг хуулсангүй.')
    return
  }
  const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'auto',
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    },
  })
  await uploadAll('bucket', (key, body, contentType) =>
    s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType })),
  )
}

async function main() {
  if (!mediaOnly) await copyTables()
  await copyMedia()
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
