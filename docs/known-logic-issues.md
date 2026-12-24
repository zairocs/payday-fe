# Known logic issues

Found while reviewing the app. Left unfixed on purpose during the redesign; they are the next phase.

## Money logic

- [x] **A sinking fund's monthly amount dropped after each contribution.** Fixed: it is worked out from the balance at the start of the month, and each month's amount can be added once.
- [x] **Recurring "Pay now" never marked a bill as paid.** Fixed: `payRecurring` logs the expense, marks the month and refuses a second payment.
- [x] **Recurring due day was always the 1st.** Fixed: the bill form has a due day from 1 to 28.
- [ ] **Loan overpayment is silently reduced.** `repayLoan` caps the amount at the remaining balance and still reports success.
- [ ] **The 7-day wait isn't enforced.** `resolveWaitItem` allows "Buy" straight away. The page now asks for confirmation first.
- [ ] **Buying a wait item with no active month loses the expense.** The item is marked bought but nothing is logged.
- [ ] **Lending or repaying with no active month skips the bucket change.** The loan is saved, but no bucket is debited or credited.
- [ ] **Sinking fund contributions don't touch any bucket.** The saved amount rises without money leaving a bucket.
- [ ] **The wait threshold setting isn't used anywhere.**
- [ ] **Idempotency keys are created per attempt.** A retried request gets a new key, so it isn't recognised as a duplicate.

## Missing behaviour

- [ ] Expenses can't be edited, deleted, searched or filtered.
- [ ] Buckets can't be added, renamed or removed after onboarding. Their split can be changed from the dashboard.
- [ ] Moving money between spend buckets has an API method but no screen.
- [ ] Payday transfers for locked buckets can't be ticked off.
- [x] Refreshing the page signed the user out. Fixed with `mockSession.ts`, labelled as mock auth. Replace it with the refresh cookie when the backend arrives.
