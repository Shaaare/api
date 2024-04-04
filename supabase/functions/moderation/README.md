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

## Validation of Moderation Labels

The `checkModerationLabels` function will check if the moderation labels are in the list of allowed labels.
This function will first check for the labels with a taxonomy level 3. 
If no labels are found or the labels are authorized, it will check for the labels with a taxonomy level 2 and repeat the process.
Otherwise it will return a false value and the post will be rejected.
