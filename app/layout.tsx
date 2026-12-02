import type { Metadata } from 'next'
import { Hind_Siliguri } from 'next/font/google'
import { AppShell } from '@/components/app-shell'
import { translate } from '@/lib/i18n'
import { getLang } from '@/lib/i18n/server'
import './globals.css'

const hind = Hind_Siliguri({
  subsets: ['bengali'],
  weight: ['400', '600', '700'],
  variable: '--font-bangla',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'ভাড়া খাতা',
  description: 'বাড়ি ও টিন শেডের ভাড়ার হিসাব',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang()

  return (
    <html lang={lang} data-scroll-behavior="smooth">
      <body className={`${hind.variable} antialiased`}>
        <AppShell lang={lang} dict={translate(lang)}>
          {children}
        </AppShell>
      </body>
    </html>
  )
}
