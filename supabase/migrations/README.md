# Database

## Deployment for dev only
For the dev environment, leave any restrinctions on the database with script :
```bash
_deployment-sql.sh
```
or
```bash
./supabase/migrations/_deployment-sql.sh
```
⚠️ This script apply prod instructions before update for dev environment.

## File names
For rls, database function or trigger, the file name must start with by "_" for dev only.

Each dev file must contain instructions for removing unnecessary rules (duplicate) in the dev environment.