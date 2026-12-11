# Netflix account and member payment API

`NetflixStatus.gs` now contains the complete combined Apps Script backend for the Admin API.

## API routes

- No query parameters: returns an object containing both `members` and `netflix`.
- `?action=status`: returns only the account-wide Netflix payment status.
- `?action=admin_confirm&password=...&name=...&pay_amount=...`: preserves the existing member-payment deduction behavior.
- POST with `action=mark_paid` and `password`: marks the Netflix account as paid and records the date.

## Default response

```json
{
  "members": [
    {
      "name": "@Member",
      "amount": 85,
      "balance": 0
    }
  ],
  "netflix": {
    "success": true,
    "paid": 0,
    "paidDate": ""
  }
}
```

## Spreadsheet

Spreadsheet ID: `10Pr6-QCFxe9BoWp_B6KL0AQqr9Q2QG0kgjG9QGYZ7rs`

- `ชีต1`: member names in column A, monthly amount in column B, outstanding balance in column C.
- `Netflix Status`: `A2` is `1` when the Netflix account is paid and `0` when unpaid; `B2` stores the last paid date.

## Deployment

1. Replace the Apps Script project's backend code with the complete contents of `NetflixStatus.gs`.
2. Set `ADMIN_PASSWORD` to the same real admin password used by the admin website. Do not leave the example value if it is not your actual password.
3. Set the Apps Script project time zone to `Asia/Bangkok`.
4. Run `installNetflixResetTrigger` once and approve permissions.
5. Deploy as a Web App, executing as you and allowing access to Anyone.
6. Update the Admin and public websites with the deployed Web App URL if it changes.

The daily trigger resets only `Netflix Status!A2` to `0` after one calendar month. It preserves `Netflix Status!B2` as the last paid date. The status endpoint also checks expiry when requested.

The monthly member rollover function `autoRolloverMonthly` is preserved. It moves each member's current amount in column B into their outstanding balance in column C, then resets column B to zero. It is not automatically scheduled by this script.
