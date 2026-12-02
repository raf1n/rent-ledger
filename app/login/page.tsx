import { LoginForm } from '@/components/login-form'
import { getLang } from '@/lib/i18n/server'
import { translate } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  const lang = await getLang()
  const dict = translate(lang)

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-8 px-6">
      <h1 className="text-3xl font-bold">{dict.appName}</h1>
      <LoginForm lang={lang} />
    </main>
  )
}
