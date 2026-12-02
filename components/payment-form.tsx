'use client'

import { useActionState, useState } from 'react'
import { recordPayment, type PaymentFormState } from '@/app/pay/actions'
import type { TenantOption } from '@/db/queries'
import { formatMonth, formatTaka, translate, type Dict, type Lang } from '@/lib/i18n'

const initialState: PaymentFormState = { errors: {} }

function errorText(code: string | undefined, dict: Dict): string | null {
  if (!code) return null
  switch (code) {
    case 'tenant_required':
      return dict.errorRequired
    case 'amount_required':
    case 'amount_invalid':
      return dict.errorAmountInvalid
    case 'month_invalid':
      return dict.errorMonthInvalid
    case 'month_outside_tenancy':
      return dict.errorMonthOutsideTenancy
    case 'month_after_current':
      return dict.errorMonthAfterCurrent
    case 'date_invalid':
      return dict.errorDateInvalid
    case 'date_after_month':
      return dict.errorDateAfterMonth
    case 'note_too_long':
      return dict.errorNoteTooLong
    default:
      return dict.errorUnknown
  }
}

function FieldError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="text-sm font-medium text-overdue">
      {message}
    </p>
  )
}

export function PaymentForm({
  options,
  lang,
  today,
  currentMonth,
  months,
}: {
  options: TenantOption[]
  lang: Lang
  today: string
  currentMonth: string
  months: string[]
}) {
  const dict = translate(lang)
  const [state, formAction, pending] = useActionState(recordPayment, initialState)

  const first = options[0]
  const [search, setSearch] = useState('')
  const [tenantId, setTenantId] = useState(first ? String(first.id) : '')
  const [amount, setAmount] = useState(first ? String(first.monthlyRent) : '')
  const [forMonth, setForMonth] = useState(first?.oldestUnpaidMonth ?? currentMonth)
  const [paidOn, setPaidOn] = useState(today)

  const selected = options.find((option) => String(option.id) === tenantId)
  const query = search.trim()
  const filtered = query
    ? options.filter(
        (option) => option.name.includes(query) || option.unitLabel.includes(query),
      )
    : options
  const visible =
    selected && !filtered.some((option) => option.id === selected.id)
      ? [selected, ...filtered]
      : filtered

  function selectTenant(id: string) {
    const next = options.find((option) => String(option.id) === id)
    setTenantId(id)
    if (next) {
      setAmount(String(next.monthlyRent))
      setForMonth(next.oldestUnpaidMonth ?? currentMonth)
    }
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="tenantId" value={tenantId} />

      <div className="flex flex-col gap-2">
        <label htmlFor="tenant-search" className="text-base font-medium">
          {dict.searchTenant}
        </label>
        <input
          id="tenant-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-12 rounded-xl border border-gray-300 px-4 text-base outline-none focus:border-overdue"
        />
        <label htmlFor="tenant" className="text-base font-medium">
          {dict.selectTenant}
        </label>
        <select
          id="tenant"
          value={tenantId}
          onChange={(event) => selectTenant(event.target.value)}
          className="h-14 rounded-xl border border-gray-300 bg-white px-4 text-base outline-none focus:border-overdue"
        >
          {visible.map((option) => (
            <option key={option.id} value={String(option.id)}>
              {option.name} · {option.unitLabel} · {option.propertyName}
            </option>
          ))}
        </select>
        <FieldError message={errorText(state.errors.tenantId, dict)} />
        {selected ? (
          <p className="text-sm text-gray-600">
            {dict.monthlyRent}: {formatTaka(selected.monthlyRent, lang)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="amount" className="text-base font-medium">
          {dict.amount}
        </label>
        <input
          id="amount"
          name="amount"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          placeholder={dict.amountHint}
          className="h-14 rounded-xl border border-gray-300 px-4 text-xl font-semibold outline-none focus:border-overdue"
        />
        <FieldError message={errorText(state.errors.amount, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="forMonth" className="text-base font-medium">
          {dict.forMonth}
        </label>
        <select
          id="forMonth"
          name="forMonth"
          value={forMonth}
          onChange={(event) => setForMonth(event.target.value)}
          className="h-14 rounded-xl border border-gray-300 bg-white px-4 text-base outline-none focus:border-overdue"
        >
          {months.map((month) => (
            <option key={month} value={month}>
              {formatMonth(month, lang)}
            </option>
          ))}
        </select>
        <FieldError message={errorText(state.errors.forMonth, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="paidOn" className="text-base font-medium">
          {dict.paidOn}
        </label>
        <input
          id="paidOn"
          name="paidOn"
          type="date"
          value={paidOn}
          max={today}
          onChange={(event) => setPaidOn(event.target.value)}
          className="h-14 rounded-xl border border-gray-300 px-4 text-base outline-none focus:border-overdue"
        />
        <FieldError message={errorText(state.errors.paidOn, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="note" className="text-base font-medium">
          {dict.note}
        </label>
        <textarea
          id="note"
          name="note"
          maxLength={200}
          rows={2}
          placeholder={dict.notePlaceholder}
          className="rounded-xl border border-gray-300 px-4 py-3 text-base outline-none focus:border-overdue"
        />
        <FieldError message={errorText(state.errors.note, dict)} />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="h-14 rounded-xl bg-overdue px-4 text-lg font-semibold text-white disabled:opacity-60"
      >
        {dict.savePayment}
      </button>
    </form>
  )
}
