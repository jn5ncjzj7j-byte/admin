# Netflix account payment status

This Apps Script backend controls the single account-wide status stored in the spreadsheet tab `Netflix Status`.

## Setup

1. Open the Google Spreadsheet and choose Extensions → Apps Script.
2. Replace the editor contents with `NetflixStatus.gs` from this folder.
3. In Apps Script, open Project Settings and set the time zone to `Asia/Bangkok`.
4. Open Project Settings → Script Properties and add:
   - Property: `ADMIN_PASSWORD`
   - Value: the same admin password you use on the admin website
5. Run `installMonthlyResetTrigger` once from the Apps Script editor and approve the requested permissions.
6. Deploy → New deployment → Web app.
7. Set Execute as to Me and access to Anyone, then deploy.
8. Copy the web app URL. It will be needed by both websites.

## API

- `?action=status` returns the account-wide paid status and last paid date.
- `?action=mark_paid&password=...` marks the Netflix account paid and records the current date.

The daily trigger resets only `Netflix Paid` to `0` after one calendar month. It keeps the last paid date as payment history. The status endpoint also checks expiry, so an expired status is corrected when the website is opened.

The script does not edit member balances in `ชีต1`.
