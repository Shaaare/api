import { supabaseService } from "../database/supabase-client.ts";
import { Height } from "../types/height-enum.ts";

/**
 * @param {number} duration - Duration in seconds
 */
export const getSignedUrl = async (path: string, height: Height, duration = 60) => {
  let publicUrl: string | undefined
  
  const { data } = await supabaseService
    .storage
    .from('global')
    .createSignedUrl(path, duration, {
      transform: {
        height,
      }
    })

  if (data) publicUrl = data.signedUrl

  return publicUrl
}