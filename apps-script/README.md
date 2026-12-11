# Netflix account payment status

This folder contains the account-wide Netflix status module. It is not a replacement for the existing member-payment backend.

## Important

Do not replace the entire Apps Script project with `NetflixStatus.gs` if that project also handles member listing and `admin_confirm`. Doing so removes those member-payment routes.

The deployed Admin Web App must keep one combined `doGet(e)` and one `doPost(e)`:

- No query parameters: return both the member list and Netflix status.
- `?action=status`: return only the Netflix status.
- `?action=admin_confirm&password=...&name=...&pay_amount=...`: preserve the existing member-payment deduction behavior and return the existing `Success` response.
- POST with `action=mark_paid` and `password`: set the account-wide status to paid and record the date.

## Default response contract

The Admin API root should return this shape:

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

The admin website accepts both this combined response and the older member-array response during migration. The public website continues to use the separate member API for member details and the Admin API's `?action=status` route for the account-wide status.

## Spreadsheet

Spreadsheet ID: `10Pr6-QCFxe9BoWp_B6KL0AQqr9Q2QG0kgjG9QGYZ7rs`

- `ชีต1`: member names in column A, monthly amount in column B, outstanding balance in column C.
- `Netflix Status`: `A2` is `1` when the Netflix account is paid and `0` when unpaid; `B2` stores the last paid date.

## Status module setup

The functions in `NetflixStatus.gs` provide the account-wide status helpers. Merge these helpers into the existing combined project without replacing its current member-payment functions. Keep only one `doGet(e)` and one `doPost(e)`, and route each action from those functions.

1. Set the Apps Script project time zone to `Asia/Bangkok`.
2. In Project Settings → Script Properties, add `ADMIN_PASSWORD` with the same admin password used by the admin website.
3. Run `installMonthlyResetTrigger` once and approve permissions.
4. Deploy the combined project as a Web App, executing as you and allowing access to Anyone.
5. Update both websites with the deployed Web App URL if it changes.

The daily trigger resets only `Netflix Status!A2` to `0` after one calendar month. It keeps `Netflix Status!B2` as the last paid date. The status endpoint also checks expiry when requested.

The status module does not edit member balances in `ชีต1`.
