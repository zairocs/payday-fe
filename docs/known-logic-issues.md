# Known logic issues

Found while reviewing the app. Ticked items are fixed; the rest are the next phase.

## Money logic

- [x] **A sinking fund's monthly amount dropped after each contribution.** Fixed: it is worked out from the balance at the start of the month, and each month's amount can be added once.
- [x] **Recurring "Pay now" never marked a bill as paid.** Fixed: `payRecurring` logs the expense, marks the month and refuses a second payment.
- [x] **Recurring due day was always the 1st.** Fixed: the bill form has a due day from 1 to 28.
- [x] **Loan overpayment was silently reduced.** Fixed: the form and `repayLoan` both refuse more than the balance.
- [x] **The 7-day wait wasn't enforced.** Fixed: Buy unlocks when the wait is over, and `resolveWaitItem` refuses it before then.
- [x] **Buying a wait item with no active month lost the expense.** Fixed: it asks for a budget month first, and the item stays waiting.
- [x] **Lending or repaying with no active month skipped the bucket change.** Fixed: both need a budget month. Borrowing doesn't, as it moves no bucket money.
- [x] **Sinking fund contributions didn't touch any bucket.** Fixed: each one is logged as "Saved for …" against the fund's bucket, so it also counts in Expenses and Reports.
- [x] **The wait threshold setting wasn't used anywhere.** Fixed: Add expense offers the wait queue from that amount up. It is set in Settings, and 0 turns it off.
- [x] **Idempotency keys were created per attempt.** Fixed: `useIdempotencyKey` keeps the key while the request stays the same.
- [x] **Setup could be skipped or run twice.** Fixed: `RequireAuth` sends new accounts to setup and finished ones away from it. A second run replaced the buckets that past expenses belong to.
- [x] **Reports stayed out of date after a new salary, loan or repayment.** Fixed: `refreshBudget` refreshes every budget screen.
- [x] **An overdue bill was left out of "Next bill".** Fixed.
- [x] **Sinking funds went by the UTC month.** Fixed: months follow the device, as the due month picker already did.
- [x] **Restoring a deleted user could duplicate an email or unblock a blocked account.** Fixed.

## Missing behaviour

- [x] Expenses couldn't be edited, deleted, searched or filtered. Fixed. Deleting one also undoes what logged it (a paid bill, a bought item, a fund contribution). Loan entries can't be changed there.
- [x] Buckets couldn't be added, renamed or removed after onboarding. Fixed in Settings. What a removed bucket held this month moves to another one.
- [x] Moving money between spend buckets had no screen. Fixed on the dashboard. No more than the bucket has left can be moved.
- [x] Money left at the end of a month was dropped. Fixed: "Salary received" offers to add it to a locked bucket.
- [x] Payday transfers for locked buckets couldn't be ticked off. Fixed on the dashboard, with `setBucketMoved`.
- [x] Refreshing the page signed the user out. Fixed with `mockSession.ts`, labelled as mock auth. Replace it with the refresh cookie when the backend arrives.
