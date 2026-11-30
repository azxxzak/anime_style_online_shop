// Ажилтны (admin) нууц үгийг шинээр тавина. Нууц үгийг terminal дээр харагдахгүйгээр асууна.
// Локал:      pnpm payload run src/reset-admin-password.ts
// Production: scripts/reset-admin-password.sh (Vercel-ээс DATABASE_URL-ийг түр татаж ажиллуулна)
import { getPayload } from 'payload'

import config from './payload.config'

function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin
    if (!stdin.isTTY) return reject(new Error('Terminal дээр ажиллуулна уу (нууц үгийг гараас асууна).'))
    process.stdout.write(question)
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let value = ''
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          process.stdout.write('\n')
          return resolve(value)
        }
        if (c === '\u0003') {
          process.stdout.write('\n')
          process.exit(130)
        }
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1)
        else value += c
      }
    }
    stdin.on('data', onData)
  })
}

// payload run нь top-level await-ийг дуустал хүлээдэг (async main()-ийг хүлээдэггүй)
try {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({ collection: 'users', depth: 0, limit: 50, overrideAccess: true })
  if (docs.length === 0) throw new Error('Ажилтан алга. /admin руу орж эхний ажилтныг үүсгэнэ үү.')

  const email = process.env.ADMIN_EMAIL || docs[0].email
  const user = docs.find((u) => u.email === email)
  if (!user) throw new Error(`${email} гэсэн ажилтан алга. Байгаа: ${docs.map((u) => u.email).join(', ')}`)

  console.log(`Ажилтан: ${user.email}`)
  const next = await askHidden('Шинэ нууц үг (8+ тэмдэгт): ')
  if (next.length < 8) throw new Error('Нууц үг хамгийн багадаа 8 тэмдэгт байна.')
  const repeat = await askHidden('Дахин бичнэ үү: ')
  if (repeat !== next) throw new Error('Хоёр нууц үг таарахгүй байна.')

  await payload.update({ collection: 'users', id: user.id, data: { password: next }, overrideAccess: true, depth: 0 })
  console.log('Нууц үг солигдлоо. /admin-д шинэ нууц үгээрээ нэвтэрнэ үү.')
  process.exit(0)
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
}
