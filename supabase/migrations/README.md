# Database

## Deployment
For the prod environment, apply the script :
```bash
deployment.sh
```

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

### Cron
  `[table]-[field]-[action]-[…]-cron.sql`
### Function
  `[field]-[action]-[…]-policy.sql`
### RLS
  `[table]-[field]-[action]-[…]-rls.sql`
### Triggers
  `[field]-[action]-[…]-trigger.sql`
### Views
  `[table]-[…]-view.sql`
### Webhooks
  `[table]-[ef]-[…]-webhook.sql`

### for dev only
For rls, database function or trigger, the file name must start with by "_" for dev only.

Each dev file must contain instructions for removing unnecessary rules (duplicate) in the dev environment.