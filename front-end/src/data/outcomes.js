// the outcome choices, shared by the Record outcome and Past negotiations screens
export const OUTCOMES = [
  { value: 'rent-lowered', label: 'Rent lowered', asksForFinalRent: true },
  {
    value: 'increase-reduced',
    label: 'Increase reduced',
    asksForFinalRent: true,
  },
  {
    value: 'accepted-as-proposed',
    label: 'Accepted as proposed',
    asksForFinalRent: false,
  },
  {
    value: 'application-accepted',
    label: 'Application accepted',
    asksForFinalRent: false,
  },
  {
    value: 'application-rejected',
    label: 'Application rejected',
    asksForFinalRent: false,
  },
  { value: 'no-response', label: 'No response yet', asksForFinalRent: false },
]
