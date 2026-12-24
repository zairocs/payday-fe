# Paydrop: product design brief

Design a responsive web app called Paydrop, a personal budgeting app organised around payday instead of the calendar month. Audience: salaried people in Pakistan (currency PKR, English UI). They mostly check it on their phone, quickly, several times a week.

The main question it answers: "How much is safe to spend right now?"

## How it works

1. The user taps "Salary received" and enters the amount. This closes the previous budget month and starts a new one.
2. The salary is split across buckets by percentage. The percentages must total 100%.
3. There are two bucket types:
   - Spend: everyday money. Expenses reduce it.
   - Locked: savings to move away on payday. Not counted as spendable.
4. Safe to spend = what is left across all spend buckets.

## Start with these two screens

Design each at 360px, 768px and 1440px, in light and dark mode. Then stop and wait for my approval before doing the rest.

**1. Dashboard**

- Safe to spend as the largest number, the current month ("Day 24 of December Payday"), and a "Salary received" button
- Payday split: one bar showing the whole salary divided into buckets. Spend buckets visibly drain as money is spent; locked buckets stay full
- Summary cards: owed to you, you owe, saved by waiting, savings rate
- Spend buckets: name, amount left, spent of allocated, progress, status (On track, Nearly used at 80%, Over budget)
- Move on payday: locked buckets, each with amount and moved / not moved
- Daily spending chart, and share of spending by bucket
- Coming up: next bills, wait-queue items and sinking funds

**2. Loans, including its forms**

- Totals: owed to you, you owe, net position, open loans
- Filters (All, Lent, Borrowed, Settled) and search by person or note
- Loan list: person, lent or borrowed, date, note, remaining amount, repaid progress, "Record repayment"
- New loan form: I lent / I borrowed, amount, person, bucket, optional note
- Record repayment form: amount, prefilled with the remaining balance. Part payments allowed; more than the balance shows an error

## Remaining screens (after approval)

- **Sign in, Register, Forgot password, Reset password**: password strength meter, show/hide password
- **Onboarding, 3 steps**: salary and region; edit bucket names, percentages and types with a live total; optional first sinking fund
- **Expenses**: search, filter by bucket, add, edit, delete with confirmation
- **Recurring bills**: name, amount, due day (1 to 28), bucket, "Pay now", and a Paid state once per month
- **Wait queue**: a 7-day pause before non-essential purchases. Shows price and days left. "Buy" unlocks after 7 days; "Drop it" is always available and adds to "saved by waiting"
- **Sinking funds**: saving towards a known future cost. Shows target, saved, due month, monthly amount needed, "Add this month's amount"
- **Reports**: planned vs spent by bucket, spending share, daily trend
- **Settings**: profile, region, wait-queue threshold, bucket editor (must total 100%), move money between spend buckets with a reason, theme, active sessions, export data
- **Admin (admins only)**: user list with search, filters, invite, and an Actions menu (view, edit, block, delete, restore); a page per user with salary, bucket split, account details and activity; a dialog to edit name and email; audit log with export. Admins see salary and bucket totals, never individual expenses
- **Add expense**: a quick form that opens from anywhere: amount, bucket, optional note

## Key flows to prototype

1. First use: Register > Onboarding > Dashboard
2. Payday: Salary received > enter amount > new split appears > mark locked buckets as moved
3. Daily: tap + > amount > bucket > save > safe to spend updates
4. Loan: New loan > record part repayment > settled
5. Impulse buy: add to wait queue > wait 7 days > buy or drop

## Navigation

- Desktop (1024px and up): left sidebar. This month (Dashboard, Expenses, Recurring bills), Planning (Wait queue, Sinking funds, Loans), Account (Reports, Settings), and Admin if permitted
- Desktop top bar: page/action search, theme switch, Add expense
- Phone and tablet: bottom bar with Home, Expenses, a central + button, Reports and More. "More" opens a sheet with every section and Sign out

## Visual style

Minimal, modern and professional. It should feel calm and trustworthy, not like a generic template.

- Glassmorphism only on the sidebar, top and bottom bars, summary cards and modals: translucent background, backdrop blur, thin light border, soft shadow
- Lists, tables and form fields on near-solid surfaces
- Subtle gradient background, one accent colour (suggested: deep blue #2B52C8 in light, #8FA8FF in dark), neutral greys
- Green and red only for money status, plus red for form errors. Always pair them with an icon or words
- One clean sans-serif with tabular numbers. Clear hierarchy and generous spacing
- Consistent corner radius and one line-icon set
- Short, subtle transitions, with a reduced-motion version

## Quality requirements

- WCAG AA contrast, visible keyboard focus, touch targets of at least 44px
- No horizontal scrolling. Tables become cards on small screens
- Design the empty, loading, error, validation and success states
- Error messages sit beside the field and say how to fix it, e.g. "Enter an amount above zero."
- Plain wording, sentence case. A button and its confirmation use the same words

## Realistic sample data

Salary PKR 150,000, day 24 of "December Payday". Safe to spend: PKR 27,400 of 67,500.

| Bucket        | Share | Type   | Allocated | Spent                |
| ------------- | ----- | ------ | --------- | -------------------- |
| Living        | 30%   | Spend  | 45,000    | 28,400               |
| Charity       | 3%    | Spend  | 4,500     | 1,500                |
| Learning      | 4%    | Spend  | 6,000     | 0                    |
| Fun           | 8%    | Spend  | 12,000    | 10,200 (nearly used) |
| Investing     | 30%   | Locked | 45,000    | moved                |
| Business fund | 15%   | Locked | 22,500    | moved                |
| Sinking funds | 10%   | Locked | 15,000    | not moved            |

- Bills: Internet 4,500 on day 10 (paid), Gym 6,000 on day 25
- Loans: lent Ahmed 15,000, repaid 5,000; borrowed 8,000 from Sara
- Wait queue: headphones 24,900, 3 days left
- Sinking fund: car insurance, 60,000 of 120,000 saved, due June 2027

Also test layouts with amounts such as PKR 1,250,000.00 and long names.

## Deliverables

1. Design tokens: colour (light and dark), type scale, spacing, radius, shadow, glass and motion
2. Components with all states: button, text and amount fields, bucket picker, segmented control, card, list row, progress bar, status badge, modal / bottom sheet, navigation, empty, error and loading states
3. The two screens above at all three widths, in both themes

It will be built with React, TypeScript, Tailwind CSS, Radix UI, Recharts and Lucide icons, so keep the design practical for those.
