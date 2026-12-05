export interface RentCharge {
  amount: number
  effectiveFrom: string
}

export function rentForMonth(charges: RentCharge[], month: string): number {
  if (charges.length === 0) return 0

  let selected: RentCharge | null = null
  let earliest: RentCharge | null = null

  for (const charge of charges) {
    if (earliest === null || charge.effectiveFrom < earliest.effectiveFrom) earliest = charge
    if (charge.effectiveFrom <= month) {
      if (selected === null || charge.effectiveFrom > selected.effectiveFrom) selected = charge
    }
  }

  return (selected ?? earliest)?.amount ?? 0
}

export function currentRent(charges: RentCharge[], todayMonth: string): number {
  return rentForMonth(charges, todayMonth)
}
