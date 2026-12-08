import { generateSystemPassword, verifyMasterRequest } from '../../utils/verifyMaster'

interface ResetPasswordBody {
  user_id: string
  new_password?: string
}

export default defineEventHandler(async (event) => {
  const { adminClient } = await verifyMasterRequest(event)

  const body = await readBody<ResetPasswordBody>(event)
  if (!body?.user_id?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Usuário inválido.' })
  }

  // Confirma que o alvo existe e não é conta Master
  const { data: targetProfile, error: profErr } = await adminClient
    .from('profiles')
    .select('id, role, full_name, email, phone, identification_code')
    .eq('id', body.user_id.trim())
    .maybeSingle()

  if (profErr || !targetProfile) {
    throw createError({ statusCode: 404, statusMessage: 'Usuário não encontrado.' })
  }

  if (targetProfile.role === 'master') {
    throw createError({ statusCode: 403, statusMessage: 'Não é permitido alterar esta conta por aqui.' })
  }

  const finalPassword = body.new_password?.trim() || generateSystemPassword('BRB')
  if (finalPassword.length < 6) {
    throw createError({ statusCode: 400, statusMessage: 'A nova senha precisa ter no mínimo 6 caracteres.' })
  }

  const { error: updateErr } = await adminClient.auth.admin.updateUserById(targetProfile.id, {
    password: finalPassword,
  })

  if (updateErr) {
    throw createError({
      statusCode: 400,
      statusMessage: updateErr.message || 'Erro ao atualizar a senha no Supabase Auth.',
    })
  }

  return {
    ok: true,
    user_id: targetProfile.id,
    role: targetProfile.role,
    full_name: targetProfile.full_name,
    email: targetProfile.email,
    phone: targetProfile.phone,
    identification_code: targetProfile.identification_code,
    password: finalPassword,
  }
})
