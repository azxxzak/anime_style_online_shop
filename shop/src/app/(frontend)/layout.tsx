import Script from 'next/script'
import React from 'react'

import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { CartProvider } from '@/lib/cart'
import './styles.css'

// Гарчиг: M PLUS Rounded 1c 900 (япон поп фонт, монгол Ө, Ү үсэгтэй — canvas-аар шалгасан).
// Dela Gothic One, Unbounded-д Ө, Ү байхгүй тул гарчигт хэрэглэхгүй. Dela-г зөвхөн катакана spine-д үлдээнэ.
// Текст: M PLUS 1p. next/font-ийн оронд <link>: browser фонтыг unicode-range-аар хэсэгчлэн татна.
const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@900&family=Dela+Gothic+One&family=M+PLUS+1p:wght@400;500;700;800&display=swap'

// Footer дэлгүүрийн тохиргоог (холбоо барих) DB-ээс уншдаг: хуудас бүрийг хүсэлт бүрт рендерлэнэ.
// Үгүй бол /cart гэх мэт хуудас build-ийн үеийн хуучин мэдээлэлтэй үлдэж, build хийхэд DB шаардана.
export const dynamic = 'force-dynamic'

export const metadata = {
  description: 'Анимэ бараа. 2-4 долоо хоногт Улаанбаатарт хүргэнэ.',
  title: 'Anime Shop',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="mn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={FONTS_URL} />
      </head>
      <body>
        {/* sakuga-vfx: файл бүр нэг custom element бүртгэнэ, core-оо хуваалцана */}
        <Script src="/sakuga-vfx/button.js" strategy="afterInteractive" />
        <Script src="/sakuga-vfx/toast.js" strategy="afterInteractive" />
        <Script src="/sakuga-vfx/input.js" strategy="afterInteractive" />
        <Script src="/sakuga-vfx/tooltip.js" strategy="afterInteractive" />
        <Script src="/sakuga-vfx/tabs.js" strategy="afterInteractive" />
        <CartProvider>
          <Header />
          <main className="page">{children}</main>
        </CartProvider>
        <Footer />
      </body>
    </html>
  )
}
