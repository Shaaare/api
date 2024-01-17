import { decode } from 'npm:jsonwebtoken@9.0.2'
import { createUserClient } from "../database/supabase-client.ts";

export const verifyServiceRole = async (req: Request) => {
  let isAdminAccess = false
  let isServiceRoleJwt = false

  /** Check service role */
  const token = req.headers.get('Authorization')?.split(' ')[1] || ''
  const decoded = decode(token) as { role: string } | null;
  if(decoded && decoded.role ==='service_role') isServiceRoleJwt = true
  
  /** Check admin access */
  const client = createUserClient(req)
  if (client) {
    const { error } = await client.auth.admin.listUsers({
      perPage: 1,
    })
    if (!error) isAdminAccess = true
  }

  return isAdminAccess && isServiceRoleJwt
}

