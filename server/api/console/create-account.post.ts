import type { Database } from '~/types/database.types'
import { generateSystemPassword, verifyMasterRequest } from '../../utils/verifyMaster'

interface BarberBatchInput {
  full_name: string
  email: string
  password?: string
  phone?: string
  specialty?: string
}

interface CreateAccountBody {
  role: 'owner' | 'barber'
  existing_owner_id?: string
  full_name?: string
  email?: string
  password?: string
  phone?: string
  // Optional: if creating a single barber, link directly to a barbershop
  barbershop_id?: string
  specialty?: string
  // Optional: if creating an owner (or new unit for existing owner), create their barbershop
  barbershop?: {
    name: string
    slug: string
    address: string
    city: string
    phone_whatsapp: string
  }
  // Optional: also create the unit's barbers in one batch
  barbers?: BarberBatchInput[]
}

interface CreatedCredential {
  role: 'owner' | 'barber'
  full_name: string
  email: string
  password: string
  existingLogin?: boolean
  phone: string | null
  identification_code: string
}

interface FailedBarber {
  full_name: string
  email: string
  reason: string
}

function slugifyServer(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export default defineEventHandler(async (event) => {
  const { adminClient } = await verifyMasterRequest(event)

  // 1. Validar payload
  const body = await readBody<CreateAccountBody>(event)
  if (body?.role !== 'owner' && body?.role !== 'barber') {
    throw createError({ statusCode: 400, statusMessage: 'Perfil inválido.' })
  }

  // Caso C: Lote de barbeiros solicitados para uma barbearia JÁ existente
  if (body.role === 'barber' && body.barbershop_id && Array.isArray(body.barbers) && body.barbers.length > 0) {
    const { data: targetShop, error: shopFindErr } = await adminClient
      .from('barbershops')
      .select('*')
      .eq('id', body.barbershop_id)
      .maybeSingle()

    if (shopFindErr || !targetShop) {
      throw createError({ statusCode: 404, statusMessage: 'Barbearia de destino não encontrada.' })
    }

    const { data: ownerProf } = await adminClient
      .from('profiles')
      .select('*')
      .eq('id', targetShop.owner_id)
      .maybeSingle()

    const createdBarbers: CreatedCredential[] = []
    const failedBarbers: FailedBarber[] = []

    for (const item of body.barbers) {
      const bName = item.full_name?.trim() || ''
      const bEmail = item.email?.trim().toLowerCase() || ''
      if (!bName || !bEmail) continue

      const bPassword = item.password?.trim() || generateSystemPassword('BAR')
      if (bPassword.length < 6) {
        failedBarbers.push({ full_name: bName, email: bEmail, reason: 'Senha com menos de 6 caracteres.' })
        continue
      }

      const { data: bAuth, error: bAuthErr } = await adminClient.auth.admin.createUser({
        email: bEmail,
        password: bPassword,
        email_confirm: true,
      })

      if (bAuthErr || !bAuth.user) {
        failedBarbers.push({
          full_name: bName,
          email: bEmail,
          reason: bAuthErr?.message || 'Erro ao criar login do barbeiro.',
        })
        continue
      }

      const bUserId = bAuth.user.id
      const { data: bProf, error: bProfErr } = await adminClient
        .from('profiles')
        .insert({
          id: bUserId,
          role: 'barber',
          full_name: bName,
          email: bEmail,
          phone: item.phone?.trim() || null,
          access_status: 'active',
        })
        .select('*')
        .single()

      if (bProfErr || !bProf) {
        await adminClient.auth.admin.deleteUser(bUserId)
        failedBarbers.push({
          full_name: bName,
          email: bEmail,
          reason: bProfErr?.message || 'Erro ao salvar perfil do barbeiro.',
        })
        continue
      }

      const { error: bLinkErr } = await adminClient.from('barbershop_barbers').insert({
        barbershop_id: targetShop.id,
        barber_id: bUserId,
        display_name: bName,
        specialty: item.specialty?.trim() || null,
        access_status: 'active',
      })

      if (bLinkErr) {
        failedBarbers.push({
          full_name: bName,
          email: bEmail,
          reason: `Login criado, mas erro ao vincular à barbearia: ${bLinkErr.message}`,
        })
        continue
      }

      createdBarbers.push({
        role: 'barber',
        full_name: bProf.full_name,
        email: bProf.email,
        password: bPassword,
        phone: bProf.phone,
        identification_code: bProf.identification_code,
      })
    }

    if (createdBarbers.length === 0 && failedBarbers.length > 0) {
      throw createError({
        statusCode: 400,
        statusMessage: failedBarbers[0]?.reason || 'Não foi possível criar os barbeiros.',
      })
    }

    const ownerFallback: CreatedCredential = {
      role: 'owner',
      full_name: ownerProf?.full_name || targetShop.name,
      email: ownerProf?.email || targetShop.email || '',
      password: '',
      existingLogin: true,
      phone: ownerProf?.phone || targetShop.phone_whatsapp,
      identification_code: ownerProf?.identification_code || targetShop.identification_code,
    }

    return {
      profile: ownerProf ?? null,
      barbershop: targetShop,
      barberLink: null,
      mainCredential: ownerFallback,
      createdBarbers,
      failedBarbers,
    }
  }

  let newUserId = ''
  let newProfile: Database['public']['Tables']['profiles']['Row']
  let mainCredential: CreatedCredential

  // Caso A: Nova unidade para um dono JÁ existente (mantém o mesmo login e senha dele!)
  if (body.role === 'owner' && body.existing_owner_id?.trim()) {
    if (!body.barbershop?.name?.trim()) {
      throw createError({ statusCode: 400, statusMessage: 'Informe os dados da nova barbearia.' })
    }

    const { data: existingProf, error: existingErr } = await adminClient
      .from('profiles')
      .select('*')
      .eq('id', body.existing_owner_id.trim())
      .eq('role', 'owner')
      .maybeSingle()

    if (existingErr || !existingProf) {
      throw createError({ statusCode: 404, statusMessage: 'Dono selecionado não encontrado.' })
    }

    newUserId = existingProf.id
    newProfile = existingProf
    mainCredential = {
      role: 'owner',
      full_name: existingProf.full_name,
      email: existingProf.email,
      password: '',
      existingLogin: true,
      phone: existingProf.phone,
      identification_code: existingProf.identification_code,
    }
  } else {
    // Caso B: Novo usuário (Dono novo OU Barbeiro avulso)
    if (!body.email?.trim() || !body.full_name?.trim()) {
      throw createError({ statusCode: 400, statusMessage: 'Nome e e-mail são obrigatórios.' })
    }
    if (body.role === 'barber' && !body.barbershop_id) {
      throw createError({ statusCode: 400, statusMessage: 'Selecione a barbearia do barbeiro.' })
    }

    const finalPassword = body.password?.trim() || generateSystemPassword(body.role === 'owner' ? 'BRB' : 'BAR')
    if (finalPassword.length < 6) {
      throw createError({ statusCode: 400, statusMessage: 'A senha precisa ter no mínimo 6 caracteres.' })
    }

    // 2. Criar usuário principal no Supabase Auth já confirmado
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: body.email.trim().toLowerCase(),
      password: finalPassword,
      email_confirm: true,
    })

    if (createErr || !created.user) {
      throw createError({
        statusCode: 400,
        statusMessage: createErr?.message || 'Erro ao criar conta de autenticação.',
      })
    }

    newUserId = created.user.id

    // 3. Inserir perfil ativo na tabela public.profiles
    const { data: insertedProf, error: profErr } = await adminClient
      .from('profiles')
      .insert({
        id: newUserId,
        role: body.role,
        full_name: body.full_name.trim(),
        email: body.email.trim().toLowerCase(),
        phone: body.phone?.trim() || null,
        access_status: 'active',
      })
      .select('*')
      .single()

    if (profErr || !insertedProf) {
      await adminClient.auth.admin.deleteUser(newUserId)
      throw createError({ statusCode: 400, statusMessage: profErr?.message || 'Erro ao salvar perfil.' })
    }

    newProfile = insertedProf
    mainCredential = {
      role: body.role,
      full_name: newProfile.full_name,
      email: newProfile.email,
      password: finalPassword,
      phone: newProfile.phone,
      identification_code: newProfile.identification_code,
    }
  }

  // 4. Se for dono com dados de barbearia, cria a unidade
  let createdShop: Database['public']['Tables']['barbershops']['Row'] | null = null
  if (body.role === 'owner' && body.barbershop?.name?.trim()) {
    const cleanSlug = slugifyServer(body.barbershop.slug || body.barbershop.name)

    const { data: shopData, error: shopErr } = await adminClient
      .from('barbershops')
      .insert({
        owner_id: newUserId,
        name: body.barbershop.name.trim(),
        slug: cleanSlug || `barbearia-${Date.now()}`,
        address: body.barbershop.address.trim(),
        city: body.barbershop.city.trim(),
        phone_whatsapp: body.barbershop.phone_whatsapp.trim(),
        email: newProfile.email,
        access_status: 'active',
      })
      .select('*')
      .single()

    if (shopErr) {
      throw createError({
        statusCode: 400,
        statusMessage: body.existing_owner_id
          ? `Erro ao cadastrar nova unidade: ${shopErr.message}`
          : `Dono criado, mas erro na barbearia: ${shopErr.message}`,
      })
    }
    createdShop = shopData
  }

  // 5. Se for dono + barbearia + lista de barbeiros enviados na solicitação, cria e vincula todos
  const createdBarbers: CreatedCredential[] = []
  const failedBarbers: FailedBarber[] = []

  if (body.role === 'owner' && createdShop && Array.isArray(body.barbers) && body.barbers.length > 0) {
    for (const item of body.barbers) {
      const bName = item.full_name?.trim() || ''
      const bEmail = item.email?.trim().toLowerCase() || ''
      if (!bName || !bEmail) continue

      const bPassword = item.password?.trim() || generateSystemPassword('BAR')
      if (bPassword.length < 6) {
        failedBarbers.push({ full_name: bName, email: bEmail, reason: 'Senha com menos de 6 caracteres.' })
        continue
      }

      const { data: bAuth, error: bAuthErr } = await adminClient.auth.admin.createUser({
        email: bEmail,
        password: bPassword,
        email_confirm: true,
      })

      if (bAuthErr || !bAuth.user) {
        failedBarbers.push({
          full_name: bName,
          email: bEmail,
          reason: bAuthErr?.message || 'Erro ao criar login do barbeiro.',
        })
        continue
      }

      const bUserId = bAuth.user.id
      const { data: bProf, error: bProfErr } = await adminClient
        .from('profiles')
        .insert({
          id: bUserId,
          role: 'barber',
          full_name: bName,
          email: bEmail,
          phone: item.phone?.trim() || null,
          access_status: 'active',
        })
        .select('*')
        .single()

      if (bProfErr || !bProf) {
        await adminClient.auth.admin.deleteUser(bUserId)
        failedBarbers.push({
          full_name: bName,
          email: bEmail,
          reason: bProfErr?.message || 'Erro ao salvar perfil do barbeiro.',
        })
        continue
      }

      const { error: bLinkErr } = await adminClient.from('barbershop_barbers').insert({
        barbershop_id: createdShop.id,
        barber_id: bUserId,
        display_name: bName,
        specialty: item.specialty?.trim() || null,
        access_status: 'active',
      })

      if (bLinkErr) {
        failedBarbers.push({
          full_name: bName,
          email: bEmail,
          reason: `Login criado, mas erro ao vincular à barbearia: ${bLinkErr.message}`,
        })
        continue
      }

      createdBarbers.push({
        role: 'barber',
        full_name: bProf.full_name,
        email: bProf.email,
        password: bPassword,
        phone: bProf.phone,
        identification_code: bProf.identification_code,
      })
    }
  }

  // 6. Se for barbeiro avulso, vincula imediatamente à barbearia escolhida
  let createdLink = null
  if (body.role === 'barber' && body.barbershop_id) {
    const { data: linkData, error: linkErr } = await adminClient
      .from('barbershop_barbers')
      .insert({
        barbershop_id: body.barbershop_id,
        barber_id: newUserId,
        display_name: (body.full_name || newProfile.full_name).trim(),
        specialty: body.specialty?.trim() || null,
        access_status: 'active',
      })
      .select('*')
      .single()

    if (linkErr) {
      throw createError({ statusCode: 400, statusMessage: `Barbeiro criado, mas erro no vínculo: ${linkErr.message}` })
    }
    createdLink = linkData
  }

  return {
    profile: newProfile,
    barbershop: createdShop,
    barberLink: createdLink,
    mainCredential,
    createdBarbers,
    failedBarbers,
  }
})
