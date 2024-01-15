# Moderation

Call the AWS Rekognition to moderate the image.

Will be triggered by a database webhook when a post is created or updated.

## Prerequierement 

**Environment variables**

Check Rekognition environment variables.

## Setup the webhook
- create webhook in dashboard
- Table -> post
- Type of webhook -> Supabase
- Edge Function -> moderation
- HTTP Headers -> add **Authorization** and **Bearer Token**