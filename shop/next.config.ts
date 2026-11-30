import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // Docker image-д (Dockerfile) зөвхөн хэрэгтэй файлуудыг багцална. Vercel-д хэрэггүй
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
  async redirects() {
    return [
      // Имэйл илгээх тохиргоо байхгүй тул ажилтны "нууц үг мартсан" хуудсыг хаана.
      // Нууц үг мартвал: scripts/reset-admin-password.sh
      { source: '/admin/forgot', destination: '/admin/login', permanent: false },
      { source: '/admin/reset/:token*', destination: '/admin/login', permanent: false },
    ]
  },
  async headers() {
    return [
      {
        // Admin хэсгийг хайлтын системд (Google г.м.) гаргахгүй. /admin-ийг өөрийг нь ч хамарна
        source: '/admin/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        // Захиалгын хуудасны URL-д нууц токен байгаа тул referrer-ээр гадагш гаргахгүй
        source: '/orders/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
