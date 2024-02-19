# Database

## EF used by frontend

### sms-verification
This endpoint should be used with user access.
Json body request example :
```json
{
    "phoneNumber": "+33600000000",
}
```

### sms-confirmation
This endpoint should be used with user access.
Json body request example :
```json
{
    "phoneNumber": "+33600000000",
    "code": "924837"
}
```

## Deployment
For the prod environment, apply the script :
```bash
deployment.sh
```

## After each deployment
⚠️ Very important :
For each database `webhook`, you must define `Authorization` in "HTTP Headers" with `service_role` token.

## Deployment for dev only
For the dev environment, first, apply the prod script :
```bash
deployment.sh
```
After, apply the script to leave any restrinctions on the database for dev environment :
```bash
_deployment.sh
```
⚠️ This script apply prod instructions before update for dev environment.

## File names

- Cron: `[table]-[field]-[action]-[…]-cron.sql`
- Function: `[field]-[action]-[…]-policy.sql`
- RLS: `[table]-[field]-[action]-[…]-rls.sql`
- Triggers: `[field]-[action]-[…]-trigger.sql`
- Views: `[table]-[…]-view.sql`
- Webhooks: `[table]-[ef]-[…]-webhook.sql`

**Files for dev enviroment only**
Use the file name must start with by `_` for dev only and add the file in `_deployment.sh`.

⚠️ All files with `_` in their name are ignored by `deployment.sh`.