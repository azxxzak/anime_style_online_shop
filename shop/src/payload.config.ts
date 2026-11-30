import { postgresAdapter } from '@payloadcms/db-postgres'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { s3Storage } from '@payloadcms/storage-s3'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Customers } from './collections/Customers'
import { Media } from './collections/Media'
import { Categories } from './collections/Categories'
import { Products } from './collections/Products'
import { SizeGuides } from './collections/SizeGuides'
import { Orders } from './collections/Orders'
import { StoreSettings } from './globals/StoreSettings'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Локалд SQLite файл (file:./shop.db), production-д Postgres (Neon гэх мэт): DATABASE_URL-аар сонгоно
const databaseUrl = process.env.DATABASE_URL || ''
const usePostgres = /^postgres(ql)?:\/\//.test(databaseUrl)

// Зургийн хадгалалт: Vercel Blob (Vercel дээр BLOB_READ_WRITE_TOKEN-ийг өөрөө тавина),
// эсвэл S3-тэй нийцтэй bucket (Cloudflare R2 гэх мэт). Аль аль нь хоосон бол локал media/ хавтас
const blobToken = process.env.BLOB_READ_WRITE_TOKEN || ''
const s3Bucket = process.env.S3_BUCKET || ''

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      afterNavLinks: ['/components/admin/TaobaoNavLink#TaobaoNavLink'],
      views: {
        taobaoImport: {
          Component: '/components/admin/TaobaoImportView#TaobaoImportView',
          path: '/taobao-import',
        },
      },
    },
  },
  collections: [Orders, Customers, Products, Categories, SizeGuides, Media, Users],
  globals: [StoreSettings],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: usePostgres
    ? postgresAdapter({
        pool: { connectionString: databaseUrl },
        // Production-д schema-г автоматаар push хийхгүй, src/migrations-ийг ажиллуулна (pnpm migrate)
        migrationDir: path.resolve(dirname, 'migrations'),
        // Сервер асахад (NODE_ENV=production) хийгдээгүй migration-ыг ажиллуулна (Docker/VPS-д CLI байхгүй)
        prodMigrations: migrations,
      })
    : sqliteAdapter({
        client: { url: databaseUrl },
      }),
  sharp,
  plugins: [
    // Нэг л хадгалалтын plugin ашиглана. Хоёулаа prefix талбарыг үргэлж нэмдэг тул schema ижил
    blobToken
      ? vercelBlobStorage({
          alwaysInsertFields: true,
          collections: { media: true },
          token: blobToken,
          // Vercel 4.5MB-аас том файлыг серверээр дамжуулж чадахгүй тул admin-аас шууд Blob руу upload хийнэ
          clientUploads: true,
        })
      : s3Storage({
          enabled: !!s3Bucket,
          // Локал SQLite болон production-ий schema ижил байхын тулд prefix талбарыг үргэлж нэмнэ
          alwaysInsertFields: true,
          collections: { media: true },
          bucket: s3Bucket,
          // Vercel 4.5MB-аас том файлыг серверээр дамжуулж чадахгүй тул admin-аас шууд bucket руу upload хийнэ
          clientUploads: true,
          config: {
            endpoint: process.env.S3_ENDPOINT || undefined,
            region: process.env.S3_REGION || 'auto',
            credentials: {
              accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
            },
            forcePathStyle: true,
            // R2 гэх мэт S3-тэй нийцтэй үйлчилгээнд AWS SDK-ийн шинэ checksum header-ууд асуудал үүсгэдэг
            requestChecksumCalculation: 'WHEN_REQUIRED',
            responseChecksumValidation: 'WHEN_REQUIRED',
          },
        }),
  ],
})
