# Reward

## User profile picture verification

- table `user`
- request type === `UPDATE`
- reward type === `reward_profile_pic`
- `profile_picture` ≠ `null, undefined or empry`
- `OLD.has_user_approval` ≠ `NEW.has_user_approval`
- `has_user_approval` === `true`
- `profile_pic_moderation` === `approved`
- `profile_pic_score` ≠ `null, undefined or empry`
- `profile_pic_score` >= `NOTATION_SCORE_MIN`
- `profile_pic_score` <= `NOTATION_SCORE_MAX`
- `user wallet address` from db **is valid**
- `userId` **don't already rewarded**

## Post verification

- table `post`
- request type === `UPDATE`
- reward type === `reward_post`
- `media_url` ≠ `null, undefined or empry`
- `OLD.has_user_approval` ≠ `NEW.has_user_approval`
- `has_user_approval` === `true`
- `moderation` === `approved`
- `score` ≠ `null, undefined or empry`
- `score` >= `NOTATION_SCORE_MIN`
- `score` <= `NOTATION_SCORE_MAX`
- `user wallet address` from db **is valid**
- `user` have **less than 3 posts today** with success or pending reward
- `postId` **don't already rewarded**

## kyc verification

- table `kyc`
- request type === `UPDATE`
- reward type === `reward_kyc`
- `OLD.status` ≠ `NEW.status`
- `status` === `verified`
- `user wallet address` from db **is valid**
- `kyc` **don't already rewarded**
- reward `amount` === `BLOCKCHAIN_REWARD_KYC`