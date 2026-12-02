import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ভাড়া খাতা',
  description: 'বাড়ি ও টিন শেডের ভাড়ার হিসাব',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body className="antialiased">{children}</body>
    </html>
  )
}
