import { supabaseService } from "../database/supabase-client.ts";
import { Resolutions } from "../types/resolutions.ts";

/**
 * @param {number} duration - Duration in seconds
 */
export const getSignedUrl = async (path: string, resolution: Resolutions, duration = 60) => {
  let publicUrl: string | undefined
  
  const { data } = await supabaseService
    .storage
    .from('global')
    .createSignedUrl(path, duration, {
      transform: {
        height: resolution,
      }
    })

  if (data) publicUrl = data.signedUrl

  return publicUrl
}