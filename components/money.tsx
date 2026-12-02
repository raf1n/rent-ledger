import { formatTaka, type Lang } from '@/lib/i18n'

export function Money({
  amount,
  lang,
  className,
}: {
  amount: number
  lang: Lang
  className?: string
}) {
  return <span className={className}>{formatTaka(amount, lang)}</span>
}
