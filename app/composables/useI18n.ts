import { computed, watch } from 'vue'

export type Locale = 'pt' | 'en' | 'es'

export interface Translations {
  metaTitle: string
  htmlLang: string
  currencySymbol: string
  numberLocale: string
  nav: {
    system: string
    brand: string
    scale: string
    hire: string
    login: string
    requestAccess: string
    openMenu: string
    closeMenu: string
  }
  videos: {
    v1: string
    v2: string
    v3: string
    v4: string
    v5: string
  }
  hero: {
    pill: string
    titleStart: string
    titleGold: string
    titleEnd: string
    subtitleBeforeOwner: string
    subtitleOwner: string
    subtitleBeforeBarber: string
    subtitleBarber: string
    subtitleBeforeClient: string
    subtitleClient: string
    subtitleEnd: string
    ctaPrimary: string
    ctaSecondary: string
    highlights: Array<{ title: string; desc: string }>
  }
  screensSection: {
    kicker: string
    titleMain: string
    titleMuted: string
    descBeforeOwner: string
    descOwner: string
    descBeforeBarber: string
    descBarber: string
    descBeforeClient: string
    descClient: string
    descEnd: string
  }
  showcase: {
    ariaTabs: string
    tabs: {
      dono: { label: string; subtitle: string }
      barbeiro: { label: string; subtitle: string }
      cliente: { label: string; subtitle: string }
    }
    owner: {
      tag: string
      title: string
      desc: string
      bullets: [string, string, string, string]
      roleMeta: string
      barbersUnit: string
      periods: { hoje: string; semana: string; mes: string }
      cashIn: string
      cashOut: string
      cashNet: string
      searchPlaceholder: string
      cutsSuffix: string
      statusBusy: string
      statusFree: string
      barberRoles: [string, string, string, string, string, string]
    }
    barber: {
      tag: string
      title: string
      descBeforeBold: string
      descBold: string
      bullets: [string, string, string, string]
      roleMeta: string
      privateBadge: string
      completedToday: string
      completedRevenue: string
      workdaysLabel: string
      days: [string, string, string, string, string, string, string]
      doneBtn: string
      finishBtn: string
      services: [string, string, string, string]
    }
    client: {
      tag: string
      title: string
      desc: string
      bullets: [string, string, string, string]
      openNow: string
      step1: string
      step2: string
      step3: string
      bookPrefix: string
      bookWith: string
      bookAt: string
      toastPrefix: string
      services: Array<{ id: string; name: string; duration: string; price: number }>
      specialties: [string, string, string]
    }
  }
  whitelabel: {
    kicker: string
    titleMain: string
    titleMuted: string
    desc: string
    barbersLabel: string
    noteTitle: string
    noteDesc: string
    teamHeader: string
    servicesHeader: string
    cta: string
    moreProfessionalsLabel: string
    organizedTeamLabel: string
    shops: {
      imperial: {
        tagline: string
        barberAreas: [string, string, string]
        services: Array<{ name: string; meta: string; price: number }>
      }
      navalha: {
        tagline: string
        barberAreas: [string, string, string]
        services: Array<{ name: string; meta: string; price: number }>
      }
    }
  }
  organization: {
    kicker: string
    titleMain: string
    titleMuted: string
    desc: string
    cards: Array<{ title: string; text: string }>
  }
  requestSection: {
    kicker: string
    titleMain: string
    titleMuted: string
    desc: string
    flow: Array<{ title: string; text: string }>
  }
  form: {
    modalTitle: string
    modalSubtitle: string
    closeModal: string
    roleOwner: string
    roleBarber: string
    nameLabel: string
    namePlaceholder: string
    shopNameLabel: string
    shopNamePlaceholder: string
    addressLabel: string
    addressPlaceholder: string
    emailLabel: string
    emailPlaceholder: string
    phoneLabel: string
    phonePlaceholder: string
    barbersSectionTitle: string
    barbersSectionHint: string
    addBarberBtn: string
    barberNamePlaceholder: string
    barberContactPlaceholder: string
    removeBarberLabel: string
    submitBtn: string
    savingBtn: string
    saveError: string
    whatsappDirectBtn: string
    confirmedEyebrow: string
    protocolLabel: string
    copyBtn: string
    copiedBtn: string
    summaryRole: string
    summaryName: string
    summaryShop: string
    summaryAddress: string
    summaryEmail: string
    summaryPhone: string
    summaryBarbers: string
    noBarbersListed: string
    sendWhatsappBtn: string
    newRequestBtn: string
    waGreeting: string
    waProtocol: string
    waRole: string
    waName: string
    waShop: string
    waAddress: string
    waEmail: string
    waPhone: string
    waBarbersList: string
  }
  footer: {
    madeBy: string
  }
  login: {
    badge: string
    title: string
    subtitle: string
    emailLabel: string
    emailPlaceholder: string
    passwordLabel: string
    passwordPlaceholder: string
    submitBtn: string
    loadingBtn: string
    backHome: string
    noAccountText: string
    requestAccessLink: string
    errInvalidCredentials: string
    errNoProfile: string
    errPending: string
    errBlockedTemp: string
    errBlockedPermanent: string
    errNoShop: string
    errGeneric: string
  }
}

const dictionaries: Record<Locale, Translations> = {
  pt: {
    metaTitle: 'Agenda do Barbeiro — Sistema para Barbearias',
    htmlLang: 'pt-BR',
    currencySymbol: 'R$',
    numberLocale: 'pt-BR',
    nav: {
      system: 'O Sistema',
      brand: 'Sua Marca',
      scale: 'Gestão & Escala',
      hire: 'Contratar',
      login: 'Entrar',
      requestAccess: 'Solicitar acesso',
      openMenu: 'Abrir menu',
      closeMenu: 'Fechar menu',
    },
    videos: {
      v1: 'Navalha clássica despertando sobre mármore preto sob luz dourada',
      v2: 'Lâmina da navalha abrindo para baixo com reflexo dourado',
      v3: 'Barbeiro molhando o pincel na espuma e passando na barba do cliente',
      v4: 'Barbeiro desenhando e raspando a barba com navalha em precisão',
      v5: 'Resultado da barba feita e visão ampla da barbearia de luxo',
    },
    hero: {
      pill: 'Sistema Completo para Barbearias',
      titleStart: 'Controle total para sua barbearia.',
      titleGold: 'Página exclusiva',
      titleEnd: 'para seus clientes.',
      subtitleBeforeOwner: 'O Agenda do Barbeiro reúne o ',
      subtitleOwner: 'Painel do Dono',
      subtitleBeforeBarber: ', a ',
      subtitleBarber: 'Área Individual de cada Barbeiro',
      subtitleBeforeClient: ' e uma ',
      subtitleClient: 'Vitrine Exclusiva com a identidade da sua marca',
      subtitleEnd: ' — com fluxo de caixa, equipe organizada e agendamento direto no WhatsApp.',
      ctaPrimary: 'Solicitar acesso',
      ctaSecondary: 'Testar as telas ao vivo',
      highlights: [
        {
          title: 'Caixa sob controle real',
          desc: 'Acompanhe entradas, saídas, serviços e saldo por unidade sem planilhas confusas.',
        },
        {
          title: 'Identidade própria da sua loja',
          desc: 'Link exclusivo com sua logo, fotos profissionais, serviços e zero mistura com outras barbearias.',
        },
        {
          title: 'Privacidade entre barbeiros',
          desc: 'Cada profissional tem tela própria com foto e nome e nunca vê a agenda de outro colega.',
        },
        {
          title: 'Feito para crescer com você',
          desc: 'Organização leve para 5 ou 20+ funcionários, em uma ou várias cidades.',
        },
      ],
    },
    screensSection: {
      kicker: 'Experimente o sistema por dentro',
      titleMain: 'Cada perfil com sua própria experiência.',
      titleMuted: 'Bonito para o cliente, prático para você.',
      descBeforeOwner: 'Navegue pelas abas abaixo e interaja com o ',
      descOwner: 'Painel do Dono',
      descBeforeBarber: ', a ',
      descBarber: 'Área do Barbeiro',
      descBeforeClient: ' e a ',
      descClient: 'Página do Cliente',
      descEnd: ' exatamente como funcionam no dia a dia da sua barbearia.',
    },
    showcase: {
      ariaTabs: 'Experiências do sistema',
      tabs: {
        dono: { label: 'Painel do Dono', subtitle: 'Caixa, equipe & unidades' },
        barbeiro: { label: 'Área do Barbeiro', subtitle: 'Agenda privada & horários' },
        cliente: { label: 'Página do Cliente', subtitle: 'Sua marca & WhatsApp' },
      },
      owner: {
        tag: 'Interativo — teste os filtros ao lado',
        title: 'Caixa, equipe e múltiplas unidades na palma da mão.',
        desc: 'Administre uma barbearia ou várias unidades em cidades diferentes sem misturar faturamento nem equipe. Troque a unidade e o período ao lado para ver o painel reagir na hora.',
        bullets: [
          'Controle real de entradas, saídas e saldo líquido',
          'Busca instantânea de barbeiros (de 5 a 20+ profissionais)',
          'Troca rápida entre unidades mantendo tudo separado',
          'Contato com clientes encaminhado direto ao WhatsApp',
        ],
        roleMeta: 'Proprietário · 2 unidades ativas',
        barbersUnit: 'barbeiros',
        periods: { hoje: 'Hoje', semana: 'Semana', mes: 'Mês' },
        cashIn: 'Entradas',
        cashOut: 'Saídas',
        cashNet: 'Saldo Líquido',
        searchPlaceholder: 'Buscar barbeiro na unidade pelo nome...',
        cutsSuffix: 'cortes',
        statusBusy: 'Em atendimento',
        statusFree: 'Disponível',
        barberRoles: [
          'Degradê & Navalha',
          'Barba Clássica',
          'Visagismo & Tesoura',
          'Fade & Acabamento',
          'Corte Social',
          'Barba Terapia',
        ],
      },
      barber: {
        tag: 'Interativo — clique nos dias e nos cortes',
        title: 'Tela individual com foto, nome e privacidade total.',
        descBeforeBold:
          'Cada profissional acessa somente a própria rotina: seus agendamentos, seus cortes e os dias em que trabalha. ',
        descBold: 'Um barbeiro nunca vê a tela ou os clientes de outro colega.',
        bullets: [
          'Privacidade garantida entre todos os profissionais da loja',
          'Clique em Concluir nos cortes ao lado para testar',
          'Clique nos dias da semana para ligar ou desligar folgas',
          'Histórico claro de clientes atendidos e cortes do dia',
        ],
        roleMeta: 'Barbeiro · Unidade Jardins',
        privateBadge: 'Agenda Privada',
        completedToday: 'Cortes concluídos hoje',
        completedRevenue: 'Produção concluída',
        workdaysLabel: 'Meus dias de trabalho (clique para alternar)',
        days: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
        doneBtn: 'Concluído',
        finishBtn: 'Concluir',
        services: ['Degradê Navalhado', 'Combo Corte + Barba', 'Barba Terapia', 'Corte Social'],
      },
      client: {
        tag: 'Interativo — simule um agendamento real',
        title: 'Uma página com a identidade visual da sua barbearia.',
        desc: 'Seu cliente acessa o link que você publica no Instagram, vê sua foto de capa, sua logo, sua equipe e agenda em poucos cliques com confirmação direta no WhatsApp da sua barbearia.',
        bullets: [
          'Visual exclusivo com logo, capa e fotos profissionais da loja',
          'Escolha do barbeiro com foto real e especialidade',
          'Horários disponíveis atualizados sem conflito',
          'Mensagem de confirmação pronta direto no WhatsApp',
        ],
        openNow: 'Jardins, São Paulo · Aberto agora',
        step1: '1. Escolha o serviço',
        step2: '2. Escolha o profissional',
        step3: '3. Horários disponíveis hoje',
        bookPrefix: 'Agendar',
        bookWith: 'com',
        bookAt: 'às',
        toastPrefix: 'Pronto! O cliente seria levado ao WhatsApp da barbearia com:',
        services: [
          { id: 'degrade', name: 'Corte Degradê Navalhado', duration: '45 min', price: 65 },
          { id: 'barba', name: 'Barba Terapia Toalha Quente', duration: '35 min', price: 55 },
          { id: 'combo', name: 'Combo Imperial Completo', duration: '75 min', price: 110 },
        ],
        specialties: ['Degradê', 'Barba', 'Tesoura'],
      },
    },
    whitelabel: {
      kicker: 'Sua marca em destaque',
      titleMain: 'A página do cliente tem a cara da sua barbearia.',
      titleMuted: 'Nunca misturada com outra loja.',
      desc: 'Você recebe o link exclusivo da sua unidade para colocar na bio do Instagram e no WhatsApp. Quem entra vê apenas sua logo, suas fotos profissionais, seus cortes e sua equipe.',
      barbersLabel: 'barbeiros',
      noteTitle: 'Sua barbearia, sua identidade',
      noteDesc:
        'Seus clientes nunca veem concorrentes nem outras lojas cadastradas na plataforma. O link da sua barbearia é 100% dedicado ao seu negócio.',
      teamHeader: 'Equipe da unidade',
      servicesHeader: 'Serviços disponíveis',
      cta: 'Agendar e encaminhar no WhatsApp',
      moreProfessionalsLabel: 'Profissionais',
      organizedTeamLabel: 'Equipe organizada',
      shops: {
        imperial: {
          tagline: 'Corte clássico, navalha e barba terapia com horário marcado.',
          barberAreas: ['Degradê & Navalha', 'Barba Clássica', 'Visagismo'],
          services: [
            { name: 'Corte Degradê Navalhado', meta: '45 min', price: 65 },
            { name: 'Barba Terapia Toalha Quente', meta: '35 min', price: 55 },
            { name: 'Combo Corte + Barba', meta: '75 min', price: 110 },
          ],
        },
        navalha: {
          tagline: 'Estilo urbano, acabamento preciso e atendimento sem espera.',
          barberAreas: ['Tesoura & Social', 'Fade & Barba', 'Acabamento'],
          services: [
            { name: 'Corte Social na Tesoura', meta: '40 min', price: 60 },
            { name: 'Acabamento + Pigmentação', meta: '30 min', price: 45 },
            { name: 'Plano Mensal VIP', meta: 'Ilimitado', price: 180 },
          ],
        },
      },
    },
    organization: {
      kicker: 'Organização em alta escala',
      titleMain: 'Muita informação,',
      titleMuted: 'visualmente leve para quem opera.',
      desc: 'Estruturado para manter sua barbearia organizada todos os dias — seja uma equipe enxuta de 5 barbeiros ou uma operação com 20+ profissionais distribuídos em várias unidades.',
      cards: [
        {
          title: 'Um dono, várias barbearias',
          text: 'Tem mais de uma unidade ou lojas em cidades diferentes? Cada unidade mantém seu próprio caixa, serviços e funcionários totalmente separados.',
        },
        {
          title: 'Organizado de 5 a 20+ funcionários',
          text: 'Busca instantânea, filtros por profissional e listas limpas para que equipes grandes nunca transformem a gestão em bagunça visual.',
        },
        {
          title: 'Pausa de férias ou desligamento sem dor de cabeça',
          text: 'Barbeiro saiu de férias ou deixou a equipe? Solicite a pausa temporária ou o encerramento definitivo do acesso direto com nosso suporte.',
        },
        {
          title: 'Ambiente exclusivo e protegido',
          text: 'Seus clientes, valores e agendamentos ficam isolados na estrutura da sua barbearia, com atendimento próximo para cada ajuste que precisar.',
        },
      ],
    },
    requestSection: {
      kicker: 'Ativação guiada',
      titleMain: 'Pronto para elevar o nível da sua barbearia?',
      titleMuted: 'Solicite seu acesso agora.',
      desc: 'Preencha os dados da sua barbearia e já cadastre sua equipe de barbeiros. Geramos seu protocolo na hora e encaminhamos tudo pronto para o WhatsApp ativar sua conta.',
      flow: [
        {
          title: 'Cadastro completo em 1 minuto',
          text: 'Informe nome, telefone, endereço da barbearia, e-mail e já inclua os barbeiros da sua unidade.',
        },
        {
          title: 'Atendimento direto no WhatsApp',
          text: 'Nossa equipe confirma seu plano, configura sua barbearia e libera todos os acessos.',
        },
        {
          title: 'Link pronto para divulgar',
          text: 'Personalize logo e fotos da sua barbearia e comece a receber agendamentos no mesmo dia.',
        },
      ],
    },
    form: {
      modalTitle: 'Solicitar acesso para sua barbearia',
      modalSubtitle: 'Preencha seus dados, o endereço da barbearia e cadastre os barbeiros da sua equipe.',
      closeModal: 'Fechar janela',
      roleOwner: 'Sou Dono de Barbearia',
      roleBarber: 'Sou Barbeiro',
      nameLabel: 'Nome completo',
      namePlaceholder: 'Carlos Henrique',
      shopNameLabel: 'Nome da barbearia',
      shopNamePlaceholder: 'Barbearia Imperial',
      addressLabel: 'Endereço completo da barbearia',
      addressPlaceholder: 'Av. Brasil, 450 — Centro, Campinas/SP',
      emailLabel: 'E-mail de acesso',
      emailPlaceholder: 'contato@suabarbearia.com',
      phoneLabel: 'Telefone / WhatsApp',
      phonePlaceholder: '(11) 99999-9999',
      barbersSectionTitle: 'Cadastrar barbeiros da barbearia',
      barbersSectionHint: 'Adicione os profissionais que vão usar o sistema (nome e telefone/WhatsApp ou e-mail).',
      addBarberBtn: 'Adicionar barbeiro',
      barberNamePlaceholder: 'Nome do barbeiro',
      barberContactPlaceholder: 'Telefone ou e-mail do barbeiro',
      removeBarberLabel: 'Remover barbeiro',
      submitBtn: 'Solicitar acesso',
      savingBtn: 'Registrando solicitação...',
      saveError: 'Não foi possível salvar agora. Tente novamente ou fale direto no WhatsApp.',
      whatsappDirectBtn: 'Falar no WhatsApp',
      confirmedEyebrow: 'Solicitação pronta para envio',
      protocolLabel: 'Seu código de protocolo',
      copyBtn: 'Copiar',
      copiedBtn: 'Copiado',
      summaryRole: 'Perfil',
      summaryName: 'Nome',
      summaryShop: 'Barbearia',
      summaryAddress: 'Endereço',
      summaryEmail: 'E-mail',
      summaryPhone: 'WhatsApp',
      summaryBarbers: 'Barbeiros cadastrados',
      noBarbersListed: 'Nenhum barbeiro informado agora',
      sendWhatsappBtn: 'Enviar solicitação no WhatsApp',
      newRequestBtn: 'Nova solicitação',
      waGreeting: 'Olá! Quero solicitar acesso ao *Agenda do Barbeiro*.',
      waProtocol: '*Protocolo:*',
      waRole: '*Perfil:*',
      waName: '*Nome:*',
      waShop: '*Barbearia:*',
      waAddress: '*Endereço:*',
      waEmail: '*E-mail:*',
      waPhone: '*Telefone:*',
      waBarbersList: '*Barbeiros da equipe:*',
    },
    footer: {
      madeBy: 'Feito por Leferli',
    },
    login: {
      badge: 'Acesso ao Sistema',
      title: 'Entrar na sua conta',
      subtitle: 'Acesse o painel da sua barbearia ou sua agenda individual de barbeiro.',
      emailLabel: 'E-mail',
      emailPlaceholder: 'voce@suabarbearia.com',
      passwordLabel: 'Senha',
      passwordPlaceholder: '••••••••',
      submitBtn: 'Entrar',
      loadingBtn: 'Verificando acesso...',
      backHome: 'Voltar ao início',
      noAccountText: 'Ainda não tem acesso para sua barbearia?',
      requestAccessLink: 'Solicitar acesso',
      errInvalidCredentials: 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.',
      errNoProfile: 'Conta não localizada no sistema. Fale com o suporte pelo WhatsApp.',
      errPending: 'Seu acesso está aguardando ativação. Em breve liberaremos sua conta.',
      errBlockedTemp: 'Seu acesso está pausado temporariamente. Fale com o responsável ou com o suporte.',
      errBlockedPermanent: 'Este acesso foi encerrado. Entre em contato com o suporte para mais informações.',
      errNoShop: 'Nenhuma barbearia ativa vinculada a este login no momento.',
      errGeneric: 'Não foi possível concluir o login agora. Tente novamente.',
    },
  },

  en: {
    metaTitle: 'Agenda do Barbeiro — Barbershop Management & Booking',
    htmlLang: 'en',
    currencySymbol: '$',
    numberLocale: 'en-US',
    nav: {
      system: 'The System',
      brand: 'Your Brand',
      scale: 'Scale & Control',
      hire: 'Get Started',
      login: 'Sign in',
      requestAccess: 'Request access',
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
    },
    videos: {
      v1: 'Classic straight razor resting on black marble under warm golden light',
      v2: 'Straight razor blade unfolding downward with a golden reflection',
      v3: 'Barber dipping shaving brush into lather and applying foam to beard',
      v4: 'Barber sculpting and shaving a beard cleanly with a straight razor',
      v5: 'Freshly finished beard and wide reveal of a luxury barbershop',
    },
    hero: {
      pill: 'Complete System for Barbershops',
      titleStart: 'Total control for your barbershop.',
      titleGold: 'An exclusive page',
      titleEnd: 'for your clients.',
      subtitleBeforeOwner: 'Agenda do Barbeiro brings together the ',
      subtitleOwner: 'Owner Dashboard',
      subtitleBeforeBarber: ', each ',
      subtitleBarber: "Barber's Private Workspace",
      subtitleBeforeClient: ', and an ',
      subtitleClient: 'Exclusive Brand Storefront',
      subtitleEnd: ' — with cash flow tracking, organized teams, and direct WhatsApp booking.',
      ctaPrimary: 'Request access',
      ctaSecondary: 'Try the live screens',
      highlights: [
        {
          title: 'Real cash flow control',
          desc: 'Track income, expenses, services, and net balance per location without messy spreadsheets.',
        },
        {
          title: 'Your shop, your identity',
          desc: 'Exclusive link with your logo, professional photos, services, and zero mix-up with other shops.',
        },
        {
          title: 'Privacy between barbers',
          desc: 'Each barber gets a personal screen with photo and name, never seeing another colleague’s schedule.',
        },
        {
          title: 'Built to scale with you',
          desc: 'Clean organization for 5 or 20+ barbers, across one or multiple cities.',
        },
      ],
    },
    screensSection: {
      kicker: 'Experience the system inside',
      titleMain: 'Every role with its own tailored screen.',
      titleMuted: 'Desirable for clients, effortless for you.',
      descBeforeOwner: 'Click the tabs below to interact with the ',
      descOwner: 'Owner Dashboard',
      descBeforeBarber: ', the ',
      descBarber: 'Barber Workspace',
      descBeforeClient: ', and the ',
      descClient: 'Client Page',
      descEnd: ' exactly as they run every day in your barbershop.',
    },
    showcase: {
      ariaTabs: 'System experiences',
      tabs: {
        dono: { label: 'Owner Dashboard', subtitle: 'Cash flow, team & locations' },
        barbeiro: { label: 'Barber Workspace', subtitle: 'Private schedule & shifts' },
        cliente: { label: 'Client Page', subtitle: 'Your brand & WhatsApp' },
      },
      owner: {
        tag: 'Interactive — try switching units and periods',
        title: 'Cash flow, team, and multiple locations at a glance.',
        desc: 'Run one shop or multiple branches in different cities without mixing revenue or staff. Switch locations and timeframes on the right to see the dashboard update live.',
        bullets: [
          'Clear tracking of revenue, expenses, and net balance',
          'Instant barber search for teams from 5 to 20+ professionals',
          'Fast switching between locations with full separation',
          'Client outreach routed directly to WhatsApp',
        ],
        roleMeta: 'Owner · 2 active locations',
        barbersUnit: 'barbers',
        periods: { hoje: 'Today', semana: 'Week', mes: 'Month' },
        cashIn: 'Income',
        cashOut: 'Expenses',
        cashNet: 'Net Balance',
        searchPlaceholder: 'Search barber by name...',
        cutsSuffix: 'cuts',
        statusBusy: 'In service',
        statusFree: 'Available',
        barberRoles: [
          'Fade & Straight Razor',
          'Classic Beard',
          'Scissors & Styling',
          'Skin Fade & Line-up',
          'Classic Cut',
          'Hot Towel Shave',
        ],
      },
      barber: {
        tag: 'Interactive — click days and appointments',
        title: 'Individual workspace with profile photo and full privacy.',
        descBeforeBold:
          'Each professional only sees their own routine: appointments, completed cuts, and working days. ',
        descBold: 'A barber can never view another colleague’s screen or clients.',
        bullets: [
          'Strict privacy between every barber in the shop',
          'Click Complete on any appointment to test live updates',
          'Click weekdays to toggle working days and days off',
          'Clear daily summary of served clients and earnings',
        ],
        roleMeta: 'Barber · Jardins Location',
        privateBadge: 'Private Schedule',
        completedToday: 'Completed cuts today',
        completedRevenue: 'Completed total',
        workdaysLabel: 'My working days (click to toggle)',
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        doneBtn: 'Completed',
        finishBtn: 'Complete',
        services: ['Skin Fade & Razor', 'Cut + Beard Combo', 'Hot Towel Shave', 'Classic Cut'],
      },
      client: {
        tag: 'Interactive — simulate a real booking',
        title: 'A booking page crafted with your barbershop identity.',
        desc: 'Your client opens the link from your Instagram bio, sees your cover photo, logo, and team, and books in seconds with instant WhatsApp confirmation.',
        bullets: [
          'Exclusive look featuring your logo, banner, and studio photos',
          'Choose a barber with real profile photo and specialty',
          'Live available time slots with zero double-booking',
          'Ready-to-send confirmation directly in your WhatsApp',
        ],
        openNow: 'Jardins, São Paulo · Open now',
        step1: '1. Choose a service',
        step2: '2. Choose your barber',
        step3: '3. Available times today',
        bookPrefix: 'Book',
        bookWith: 'with',
        bookAt: 'at',
        toastPrefix: 'Done! Your client would open your WhatsApp with:',
        services: [
          { id: 'degrade', name: 'Razor Skin Fade', duration: '45 min', price: 65 },
          { id: 'barba', name: 'Hot Towel Beard Therapy', duration: '35 min', price: 55 },
          { id: 'combo', name: 'Imperial Full Combo', duration: '75 min', price: 110 },
        ],
        specialties: ['Fade', 'Beard', 'Scissors'],
      },
    },
    whitelabel: {
      kicker: 'Your brand front and center',
      titleMain: 'Your client page reflects your barbershop.',
      titleMuted: 'Never mixed with another shop.',
      desc: 'You receive an exclusive link for your location to share on Instagram and WhatsApp. Visitors see only your logo, professional photos, services, and barbers.',
      barbersLabel: 'barbers',
      noteTitle: 'Your barbershop, your identity',
      noteDesc:
        'Your clients never see competitors or other shops on the platform. Your link is 100% dedicated to your brand.',
      teamHeader: 'Shop team',
      servicesHeader: 'Available services',
      cta: 'Book and send via WhatsApp',
      moreProfessionalsLabel: 'Professionals',
      organizedTeamLabel: 'Organized team',
      shops: {
        imperial: {
          tagline: 'Classic cuts, straight razor shaves, and scheduled beard care.',
          barberAreas: ['Fade & Razor', 'Classic Beard', 'Styling'],
          services: [
            { name: 'Razor Skin Fade', meta: '45 min', price: 65 },
            { name: 'Hot Towel Beard Therapy', meta: '35 min', price: 55 },
            { name: 'Cut + Beard Combo', meta: '75 min', price: 110 },
          ],
        },
        navalha: {
          tagline: 'Urban style, crisp line-ups, and zero waiting room lines.',
          barberAreas: ['Scissors & Classic', 'Fade & Beard', 'Line-up'],
          services: [
            { name: 'Classic Scissor Cut', meta: '40 min', price: 60 },
            { name: 'Line-up & Beard Trim', meta: '30 min', price: 45 },
            { name: 'VIP Monthly Plan', meta: 'Unlimited', price: 180 },
          ],
        },
      },
    },
    organization: {
      kicker: 'Built for scale',
      titleMain: 'High volume of data,',
      titleMuted: 'visually calm for daily operations.',
      desc: 'Structured to keep your barbershop effortless every day — whether you have 5 barbers in one shop or 20+ professionals across multiple cities.',
      cards: [
        {
          title: 'One owner, multiple barbershops',
          text: 'Running more than one location or shops in different cities? Every branch keeps its own cash flow, services, and staff completely separate.',
        },
        {
          title: 'Organized from 5 to 20+ barbers',
          text: 'Instant search, filters by professional, and clean lists so large teams never turn management into visual clutter.',
        },
        {
          title: 'Effortless vacation pause or offboarding',
          text: 'Barber went on vacation or left the team? Request a temporary pause or permanent access removal quickly through our support.',
        },
        {
          title: 'Dedicated & protected workspace',
          text: 'Your clients, revenue, and bookings stay strictly isolated inside your shop environment with hands-on support whenever you need.',
        },
      ],
    },
    requestSection: {
      kicker: 'Guided onboarding',
      titleMain: 'Ready to elevate your barbershop?',
      titleMuted: 'Request your access now.',
      desc: 'Fill in your barbershop details and register your barbers right away. We generate your request code immediately and connect you via WhatsApp to activate your account.',
      flow: [
        {
          title: 'Complete setup in 1 minute',
          text: 'Enter your name, phone, barbershop address, email, and list the barbers on your team.',
        },
        {
          title: 'Direct WhatsApp onboarding',
          text: 'Our team confirms your plan, configures your shop, and delivers all accounts ready to use.',
        },
        {
          title: 'Ready-to-share booking link',
          text: 'Add your logo and photos and start taking bookings the very same day.',
        },
      ],
    },
    form: {
      modalTitle: 'Request access for your barbershop',
      modalSubtitle: 'Enter your details, barbershop address, and add the barbers on your team.',
      closeModal: 'Close modal',
      roleOwner: 'I am a Barbershop Owner',
      roleBarber: 'I am a Barber',
      nameLabel: 'Full name',
      namePlaceholder: 'Carlos Henrique',
      shopNameLabel: 'Barbershop name',
      shopNamePlaceholder: 'Imperial Barbershop',
      addressLabel: 'Full barbershop address',
      addressPlaceholder: '450 Main Ave — Downtown, Miami/FL',
      emailLabel: 'Access email',
      emailPlaceholder: 'contact@yourbarbershop.com',
      phoneLabel: 'Phone / WhatsApp',
      phonePlaceholder: '+1 (555) 999-9999',
      barbersSectionTitle: 'Register your barbers',
      barbersSectionHint: 'Add the professionals who will use the system (name and phone/WhatsApp or email).',
      addBarberBtn: 'Add barber',
      barberNamePlaceholder: 'Barber name',
      barberContactPlaceholder: 'Barber phone or email',
      removeBarberLabel: 'Remove barber',
      submitBtn: 'Request access',
      savingBtn: 'Submitting request...',
      saveError: 'Could not save right now. Please try again or reach us directly on WhatsApp.',
      whatsappDirectBtn: 'Chat on WhatsApp',
      confirmedEyebrow: 'Request ready to send',
      protocolLabel: 'Your request code',
      copyBtn: 'Copy',
      copiedBtn: 'Copied',
      summaryRole: 'Role',
      summaryName: 'Name',
      summaryShop: 'Barbershop',
      summaryAddress: 'Address',
      summaryEmail: 'Email',
      summaryPhone: 'WhatsApp',
      summaryBarbers: 'Registered barbers',
      noBarbersListed: 'No barbers added yet',
      sendWhatsappBtn: 'Send request on WhatsApp',
      newRequestBtn: 'New request',
      waGreeting: 'Hello! I would like to request access to *Agenda do Barbeiro*.',
      waProtocol: '*Request Code:*',
      waRole: '*Role:*',
      waName: '*Name:*',
      waShop: '*Barbershop:*',
      waAddress: '*Address:*',
      waEmail: '*Email:*',
      waPhone: '*Phone:*',
      waBarbersList: '*Team Barbers:*',
    },
    footer: {
      madeBy: 'By Leferli',
    },
    login: {
      badge: 'System Access',
      title: 'Sign in to your account',
      subtitle: 'Access your barbershop dashboard or your individual barber schedule.',
      emailLabel: 'Email',
      emailPlaceholder: 'you@yourbarbershop.com',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••',
      submitBtn: 'Sign in',
      loadingBtn: 'Verifying access...',
      backHome: 'Back to home',
      noAccountText: "Don't have access for your barbershop yet?",
      requestAccessLink: 'Request access',
      errInvalidCredentials: 'Incorrect email or password. Please check your credentials and try again.',
      errNoProfile: 'Account not found in the system. Please contact support on WhatsApp.',
      errPending: 'Your access is awaiting activation. We will notify you shortly.',
      errBlockedTemp: 'Your access is temporarily paused. Please contact your manager or support.',
      errBlockedPermanent: 'This access has been deactivated. Contact support for more information.',
      errNoShop: 'No active barbershop is currently linked to this account.',
      errGeneric: 'Could not complete sign in right now. Please try again.',
    },
  },

  es: {
    metaTitle: 'Agenda do Barbeiro — Sistema de Gestión y Citas para Barberías',
    htmlLang: 'es',
    currencySymbol: '$',
    numberLocale: 'es-ES',
    nav: {
      system: 'El Sistema',
      brand: 'Tu Marca',
      scale: 'Gestión y Escala',
      hire: 'Contratar',
      login: 'Ingresar',
      requestAccess: 'Solicitar acceso',
      openMenu: 'Abrir menú',
      closeMenu: 'Cerrar menú',
    },
    videos: {
      v1: 'Navaja clásica sobre mármol negro bajo luz dorada',
      v2: 'Hoja de navaja abriéndose hacia abajo con reflejo dorado',
      v3: 'Barbero mojando la brocha en espuma y aplicándola en la barba del cliente',
      v4: 'Barbero perfilando y afeitando la barba con navaja de precisión',
      v5: 'Resultado del afeitado y vista amplia de la barbería de lujo',
    },
    hero: {
      pill: 'Sistema Completo para Barberías',
      titleStart: 'Control total para tu barbería.',
      titleGold: 'Página exclusiva',
      titleEnd: 'para tus clientes.',
      subtitleBeforeOwner: 'Agenda do Barbeiro reúne el ',
      subtitleOwner: 'Panel del Dueño',
      subtitleBeforeBarber: ', el ',
      subtitleBarber: 'Área Individual de cada Barbero',
      subtitleBeforeClient: ' y una ',
      subtitleClient: 'Vitrina Exclusiva con la identidad de tu marca',
      subtitleEnd: ' — con flujo de caja, equipo organizado y citas directas a WhatsApp.',
      ctaPrimary: 'Solicitar acceso',
      ctaSecondary: 'Probar las pantallas en vivo',
      highlights: [
        {
          title: 'Caja bajo control real',
          desc: 'Controla entradas, salidas, servicios y saldo neto por sucursal sin hojas confusas.',
        },
        {
          title: 'Identidad propia de tu barbería',
          desc: 'Enlace exclusivo con tu logo, fotos profesionales, servicios y cero mezcla con otras barberías.',
        },
        {
          title: 'Privacidad entre barberos',
          desc: 'Cada profesional tiene su propia pantalla con foto y nombre y nunca ve la agenda de otro colega.',
        },
        {
          title: 'Hecho para crecer contigo',
          desc: 'Organización clara para 5 o más de 20 barberos, en una o varias ciudades.',
        },
      ],
    },
    screensSection: {
      kicker: 'Explora el sistema por dentro',
      titleMain: 'Cada perfil con su propia experiencia.',
      titleMuted: 'Atractivo para el cliente, práctico para ti.',
      descBeforeOwner: 'Navega por las pestañas e interactúa con el ',
      descOwner: 'Panel del Dueño',
      descBeforeBarber: ', el ',
      descBarber: 'Área del Barbero',
      descBeforeClient: ' y la ',
      descClient: 'Página del Cliente',
      descEnd: ' exactamente como funcionan en el día a día de tu barbería.',
    },
    showcase: {
      ariaTabs: 'Experiencias del sistema',
      tabs: {
        dono: { label: 'Panel del Dueño', subtitle: 'Caja, equipo y sucursales' },
        barbeiro: { label: 'Área del Barbero', subtitle: 'Agenda privada y horarios' },
        cliente: { label: 'Página del Cliente', subtitle: 'Tu marca y WhatsApp' },
      },
      owner: {
        tag: 'Interactivo — prueba los filtros al lado',
        title: 'Caja, equipo y múltiples sucursales en la palma de tu mano.',
        desc: 'Administra una barbería o varias sucursales en distintas ciudades sin mezclar ingresos ni personal. Cambia de sucursal y período al lado para ver el panel actualizarse al instante.',
        bullets: [
          'Control real de entradas, salidas y saldo neto',
          'Búsqueda instantánea de barberos (de 5 a 20+ profesionales)',
          'Cambio rápido entre sucursales manteniendo todo separado',
          'Contacto con clientes enviado directo a WhatsApp',
        ],
        roleMeta: 'Propietario · 2 sucursales activas',
        barbersUnit: 'barberos',
        periods: { hoje: 'Hoy', semana: 'Semana', mes: 'Mes' },
        cashIn: 'Entradas',
        cashOut: 'Salidas',
        cashNet: 'Saldo Neto',
        searchPlaceholder: 'Buscar barbero por nombre...',
        cutsSuffix: 'cortes',
        statusBusy: 'En atención',
        statusFree: 'Disponible',
        barberRoles: [
          'Degradado y Navaja',
          'Barba Clásica',
          'Visagismo y Tijera',
          'Fade y Perfilado',
          'Corte Clásico',
          'Barba Terapia',
        ],
      },
      barber: {
        tag: 'Interactivo — haz clic en los días y cortes',
        title: 'Pantalla individual con foto, nombre y privacidad total.',
        descBeforeBold:
          'Cada profesional accede únicamente a su propia rutina: sus citas, sus cortes y los días que trabaja. ',
        descBold: 'Un barbero nunca puede ver la pantalla ni los clientes de otro compañero.',
        bullets: [
          'Privacidad garantizada entre todos los barberos del local',
          'Haz clic en Completar en los cortes al lado para probar',
          'Haz clic en los días de la semana para activar o pausar descansos',
          'Resumen claro de clientes atendidos y cortes del día',
        ],
        roleMeta: 'Barbero · Sucursal Jardins',
        privateBadge: 'Agenda Privada',
        completedToday: 'Cortes completados hoy',
        completedRevenue: 'Producción completada',
        workdaysLabel: 'Mis días de trabajo (clic para cambiar)',
        days: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
        doneBtn: 'Completado',
        finishBtn: 'Completar',
        services: ['Degradado a Navaja', 'Combo Corte + Barba', 'Barba Terapia', 'Corte Clásico'],
      },
      client: {
        tag: 'Interactivo — simula una reserva real',
        title: 'Una página con la identidad visual de tu barbería.',
        desc: 'Tu cliente entra desde el enlace de tu Instagram, ve tu foto de portada, tu logo y tu equipo, y reserva en segundos con confirmación directa en el WhatsApp de tu barbería.',
        bullets: [
          'Diseño exclusivo con logo, portada y fotos profesionales del local',
          'Elección del barbero con foto real y especialidad',
          'Horarios disponibles actualizados sin cruces',
          'Mensaje de confirmación listo directo en WhatsApp',
        ],
        openNow: 'Jardins, São Paulo · Abierto ahora',
        step1: '1. Elige el servicio',
        step2: '2. Elige al profesional',
        step3: '3. Horarios disponibles hoy',
        bookPrefix: 'Reservar',
        bookWith: 'con',
        bookAt: 'a las',
        toastPrefix: '¡Listo! El cliente pasaría a tu WhatsApp con:',
        services: [
          { id: 'degrade', name: 'Corte Degradado a Navaja', duration: '45 min', price: 65 },
          { id: 'barba', name: 'Barba Terapia Toalla Caliente', duration: '35 min', price: 55 },
          { id: 'combo', name: 'Combo Imperial Completo', duration: '75 min', price: 110 },
        ],
        specialties: ['Degradado', 'Barba', 'Tijera'],
      },
    },
    whitelabel: {
      kicker: 'Tu marca como protagonista',
      titleMain: 'La página del cliente lleva el estilo de tu barbería.',
      titleMuted: 'Nunca mezclada con otro local.',
      desc: 'Recibes el enlace exclusivo de tu sucursal para publicar en Instagram y WhatsApp. Quien entra solo ve tu logo, tus fotos profesionales, tus cortes y tu equipo.',
      barbersLabel: 'barberos',
      noteTitle: 'Tu barbería, tu identidad',
      noteDesc:
        'Tus clientes nunca ven competencia ni otros locales registrados en la plataforma. El enlace de tu barbería es 100% para tu negocio.',
      teamHeader: 'Equipo de la sucursal',
      servicesHeader: 'Servicios disponibles',
      cta: 'Reservar y enviar por WhatsApp',
      moreProfessionalsLabel: 'Profesionales',
      organizedTeamLabel: 'Equipo organizado',
      shops: {
        imperial: {
          tagline: 'Corte clásico, navaja y barba terapia con cita previa.',
          barberAreas: ['Degradado y Navaja', 'Barba Clásica', 'Visagismo'],
          services: [
            { name: 'Corte Degradado a Navaja', meta: '45 min', price: 65 },
            { name: 'Barba Terapia Toalla Caliente', meta: '35 min', price: 55 },
            { name: 'Combo Corte + Barba', meta: '75 min', price: 110 },
          ],
        },
        navalha: {
          tagline: 'Estilo urbano, perfilado preciso y atención sin esperas.',
          barberAreas: ['Tijera y Clásico', 'Fade y Barba', 'Perfilado'],
          services: [
            { name: 'Corte Clásico a Tijera', meta: '40 min', price: 60 },
            { name: 'Perfilado y Pigmentación', meta: '30 min', price: 45 },
            { name: 'Plan Mensual VIP', meta: 'Ilimitado', price: 180 },
          ],
        },
      },
    },
    organization: {
      kicker: 'Organización a gran escala',
      titleMain: 'Mucha información,',
      titleMuted: 'visualmente ligera para operar.',
      desc: 'Diseñado para mantener tu barbería organizada cada día — tanto con un equipo de 5 barberos como con más de 20 profesionales en varias sucursales.',
      cards: [
        {
          title: 'Un dueño, varias barberías',
          text: '¿Tienes más de un local o sucursales en distintas ciudades? Cada barbería mantiene su caja, servicios y empleados totalmente separados.',
        },
        {
          title: 'Organizado de 5 a 20+ empleados',
          text: 'Búsqueda instantánea, filtros por profesional y listas limpias para que los equipos grandes nunca generen desorden visual.',
        },
        {
          title: 'Pausa por vacaciones o baja sin complicaciones',
          text: '¿Un barbero salió de vacaciones o dejó el equipo? Solicita la pausa temporal o el cierre definitivo del acceso con nuestro soporte.',
        },
        {
          title: 'Entorno exclusivo y protegido',
          text: 'Tus clientes, montos y citas se mantienen aislados dentro de tu barbería, con acompañamiento cercano para cada ajuste.',
        },
      ],
    },
    requestSection: {
      kicker: 'Activación guiada',
      titleMain: '¿Listo para elevar el nivel de tu barbería?',
      titleMuted: 'Solicita tu acceso ahora.',
      desc: 'Completa los datos de tu barbería y registra a tu equipo de barberos. Generamos tu protocolo al instante y enviamos todo listo a WhatsApp para activar tu cuenta.',
      flow: [
        {
          title: 'Registro completo en 1 minuto',
          text: 'Ingresa tu nombre, teléfono, dirección de la barbería, correo y agrega a los barberos de tu local.',
        },
        {
          title: 'Atención directa por WhatsApp',
          text: 'Nuestro equipo confirma tu plan, configura tu barbería y entrega todos los accesos.',
        },
        {
          title: 'Enlace listo para compartir',
          text: 'Personaliza el logo y fotos de tu barbería y empieza a recibir reservas el mismo día.',
        },
      ],
    },
    form: {
      modalTitle: 'Solicitar acceso para tu barbería',
      modalSubtitle: 'Completa tus datos, la dirección de la barbería y registra a los barberos de tu equipo.',
      closeModal: 'Cerrar ventana',
      roleOwner: 'Soy Dueño de Barbería',
      roleBarber: 'Soy Barbero',
      nameLabel: 'Nombre completo',
      namePlaceholder: 'Carlos Henrique',
      shopNameLabel: 'Nombre de la barbería',
      shopNamePlaceholder: 'Barbería Imperial',
      addressLabel: 'Dirección completa de la barbería',
      addressPlaceholder: 'Av. Central, 450 — Centro, Madrid',
      emailLabel: 'Correo de acceso',
      emailPlaceholder: 'contacto@tubarberia.com',
      phoneLabel: 'Teléfono / WhatsApp',
      phonePlaceholder: '+34 600 000 000',
      barbersSectionTitle: 'Registrar barberos de la barbería',
      barbersSectionHint: 'Agrega a los profesionales que usarán el sistema (nombre y teléfono/WhatsApp o correo).',
      addBarberBtn: 'Agregar barbero',
      barberNamePlaceholder: 'Nombre del barbero',
      barberContactPlaceholder: 'Teléfono o correo del barbero',
      removeBarberLabel: 'Eliminar barbero',
      submitBtn: 'Solicitar acceso',
      savingBtn: 'Registrando solicitud...',
      saveError: 'No pudimos guardar ahora. Inténtalo de nuevo o escríbenos directo por WhatsApp.',
      whatsappDirectBtn: 'Hablar por WhatsApp',
      confirmedEyebrow: 'Solicitud lista para enviar',
      protocolLabel: 'Tu código de protocolo',
      copyBtn: 'Copiar',
      copiedBtn: 'Copiado',
      summaryRole: 'Perfil',
      summaryName: 'Nombre',
      summaryShop: 'Barbería',
      summaryAddress: 'Dirección',
      summaryEmail: 'Correo',
      summaryPhone: 'WhatsApp',
      summaryBarbers: 'Barberos registrados',
      noBarbersListed: 'Ningún barbero agregado por ahora',
      sendWhatsappBtn: 'Enviar solicitud por WhatsApp',
      newRequestBtn: 'Nueva solicitud',
      waGreeting: '¡Hola! Quiero solicitar acceso a *Agenda do Barbeiro*.',
      waProtocol: '*Protocolo:*',
      waRole: '*Perfil:*',
      waName: '*Nombre:*',
      waShop: '*Barbería:*',
      waAddress: '*Dirección:*',
      waEmail: '*Correo:*',
      waPhone: '*Teléfono:*',
      waBarbersList: '*Barberos del equipo:*',
    },
    footer: {
      madeBy: 'Hecho por Leferli',
    },
    login: {
      badge: 'Acceso al Sistema',
      title: 'Ingresa a tu cuenta',
      subtitle: 'Accede al panel de tu barbería o a tu agenda individual de barbero.',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'tu@tubarberia.com',
      passwordLabel: 'Contraseña',
      passwordPlaceholder: '••••••••',
      submitBtn: 'Ingresar',
      loadingBtn: 'Verificando acceso...',
      backHome: 'Volver al inicio',
      noAccountText: '¿Aún no tienes acceso para tu barbería?',
      requestAccessLink: 'Solicitar acceso',
      errInvalidCredentials: 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.',
      errNoProfile: 'Cuenta no encontrada en el sistema. Escríbenos por WhatsApp.',
      errPending: 'Tu acceso está pendiente de activación. Te avisaremos pronto.',
      errBlockedTemp: 'Tu acceso está pausado temporalmente. Habla con el encargado o soporte.',
      errBlockedPermanent: 'Este acceso fue desactivado. Contacta al soporte para más información.',
      errNoShop: 'No hay ninguna barbería activa vinculada a esta cuenta.',
      errGeneric: 'No pudimos completar el inicio de sesión ahora. Inténtalo de nuevo.',
    },
  },
}

export function useI18n() {
  const locale = useState<Locale>('agenda-locale', () => 'pt')
  const t = computed<Translations>(() => dictionaries[locale.value])

  function setLocale(next: Locale) {
    locale.value = next
    if (import.meta.client) {
      localStorage.setItem('agenda_locale', next)
    }
  }

  function initLocale() {
    if (!import.meta.client) return
    const saved = localStorage.getItem('agenda_locale') as Locale | null
    if (saved === 'pt' || saved === 'en' || saved === 'es') {
      locale.value = saved
    }
    document.documentElement.lang = dictionaries[locale.value].htmlLang
    document.title = dictionaries[locale.value].metaTitle
  }

  if (import.meta.client) {
    watch(locale, (val) => {
      document.documentElement.lang = dictionaries[val].htmlLang
      document.title = dictionaries[val].metaTitle
    })
  }

  function formatMoney(amount: number): string {
    const cfg = dictionaries[locale.value]
    const formatted = amount.toLocaleString(cfg.numberLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    return `${cfg.currencySymbol} ${formatted}`
  }

  function formatShortPrice(amount: number): string {
    return `${dictionaries[locale.value].currencySymbol} ${amount}`
  }

  return {
    locale,
    t,
    setLocale,
    initLocale,
    formatMoney,
    formatShortPrice,
  }
}
