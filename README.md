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

# Gen AES keys
npm run genAesKey

# Gen Database typing
npm run genTypes

# Deployment
npm run deploy:sql # but Recommend: ./supabase/migrations/deployment-sql.sh
```

## AES
It's very important to generate AES keys and set it in `.env` file. Use commande `npm run genAesKey` to generate KEY and AAD values and set it in .env with names values `AES_KEY` & `AES_AAD`.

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
1) Prepare your database url:
    `protocol://username:password@host:port/dbname` or `username:password@host:port/dbname`
2) Use command: 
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

# RGPD

## Sensitive data

### Table `public`.`user`

- birthdate
- email
- full_name
- display_name
- mobile_phone
- presentation
- profile_pic (user selfie)
- sms_verification

### Table `public`.`pin`

- code

### Table `public`.`user_push_token`

- push_token

### Table `public`.`kyc`

- session_id
- fingerprint
- stripe_response

### Table `auth`.`users`

- Display Name
- Email
- Phone

## Process list

### Auhtentification

This process is used to initialize the user's account. The sensitive data is stored in tables `auth`.`users`and `public`.`user`. Used by Supabase authentication: `Display Name`, `Email` and `Phone` from `auth`.`users`. Used by Shaaare app: `email`, `display_name` and `mobile_phone` from `public`.`user` and `code` from `public`.`pin`.

### User verification by sms

When user change the phoneNumber, we send a sms to the new phoneNumber. The sensitive data is stored in `public`.`user`.`sms_verification`.

### KYC

KYC procedure for verifying the identity of users with Stripe. This process limit the exposure of our application's reward system to hacker attacks. The sensitive data is stored in: `full_name`, `birthdate` from `public`.`user` and `session_id`, `fingerprint`, `stripe_response` from `public`.`kyc`.

### Mobile notification

This process is used to send a notification to the user's mobile phone. The sensitive data is stored in `public`.`user_push_token`.`push_token`.

### Wallet

To access the wallet, the user must be authenticated an use her pin code to update this. The sensitive data is stored in `public`.`pin`.`code`.

### Acount deletion

For the account deletion processing, post (with post files), wallet, kyc, terms, pin, user_push_token and auth.users rows are deleted from the user id. From user table the values `birthdate`, `display_name`, `email`, `full_name`, `presentation`, `profile_pic`, `profile_pic_original` and `sms_verification` are set null for anonimize user. `username` and `mobile_phone` cannot be null and it's set with value `{{user_id}}_deleted`.
