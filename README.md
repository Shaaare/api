# Shaaare API

## Command
```sh
# Environment variables
npm run getEnv
npm run getEnv:dev # doppler auto inititalize

# Run local environment with docker
npm run start
npm run stop
npm run restart

# Watch local logs
npm run log:edge
npm run log:database
npm run log:bucket
npm run log:storage

# Gen Database typing
npm run genTypes

# Deployment
npm run deploy:sql # but Recommend: ./supabase/migrations/deployment-sql.sh
```

## Supabase local
```
  API URL       : http://127.0.0.1:54321
  GraphQL URL   : http://127.0.0.1:54321/graphql/v1
  DB URL        : postgresql://postgres:postgres@127.0.0.1:54322/postgres
  Studio URL    : http://127.0.0.1:54323
  Inbucket URL  : http://127.0.0.1:54324
```

## Database
To deploy <b>Views</b>, <b>RLS</b>, <b>Triggers</b> and <b>SQL Functions</b>: 
1) prepare your database url :
    `protocol://username:password@host:port/dbname` or `username:password@host:port/dbname`
2) use command: 
    ```bash
      # Recommended: use this command
      ./supabase/migrations/deployment-sql.sh
    ```
    or
    ```bash
      # Alternative: but not full compatible with shell command
      npm run deploy:sql
    ```

## Edge Functions

```bash
# Deployment
npx supabase login # if not already
npx supabase functions deploy <my-function-name> --project-ref <project-id>
```

- [Doc](https://app.nuclino.com/Smartness/01-Ko-and-Shaaare-Tech/Edge-Functions-bb6770a0-371d-4f33-9b50-821a6ff03752)

- [Scripts](https://github.com/Shaaare/api/tree/main/supabase/functions)

## Logs
The `Logger` from `supabase\functions\utils\error\logger.ts`, format the logs for better readability. The format is: `<emoji> [<tag>] [IID-<instance-id>] (time: <x>ms) message`. Time is the duration in seconds between calling the edge function and displaying the log. For exemple: 
```
🟢 [SUCCESS] [IID-492189] (time: 12914ms) Post 43 score updated with 80.
```

## Supabase Login
- [Doc](https://supabase.com/docs/guides/auth/auth-email)

## Supabase Database
Project initialisation: [Nuclino](https://app.nuclino.com/Smartness/01-Ko-and-Shaaare-Tech/Database-8995dbc7-4869-4616-8ee6-be85c5cd85a4)
### RLS

- [Docs](https://supabase.com/docs/guides/auth/row-level-security)

- [Scripts](https://github.com/Shaaare/api/tree/main/supabase/migrations/rls)

### Trigger

- [Doc](https://www.postgresql.org/docs/current/plpgsql-trigger.html)

- [Script](https://github.com/Shaaare/api/tree/main/supabase/migrations/triggers)

### View
- [Script](https://github.com/Shaaare/api/tree/main/supabase/migrations/views)

## EF used by frontend

### rollback-profile-pic
This endpoint should be used with user access.
No Json body request.

Endpoint successfull workflow:
1. User set `profile_pic` and `profile_pic_original` with same value.
2. EF notation save score in `profile_pic_score` and `profile_pic_score_original` with same value.
3. User change `profile_pic`. `original` values not change.
4. EF notation save score in `profile_pic_score`. The `original` values not change.
5. User revoke new score.
6. User call `rollback-profile-pic` endpoint and the `original` values duplicated to `profile_pic` and `profile_pic_score`.

### sms-verification
This endpoint should be used with user access.
Json body request example:
```json
{
    "phoneNumber": "+33600000000",
}
```

### sms-confirmation
This endpoint should be used with user access.
Json body request example:
```json
{
    "phoneNumber": "+33600000000",
    "code": "924837"
}
```