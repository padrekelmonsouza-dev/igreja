import { LITURGICAL_FASTS, LITURGICAL_NOTE, MAJOR_FEASTS } from "../src/data/calendar";
import { CATECHESIS_PATHS, CATECHESIS_TOPICS } from "../src/data/catechesis";
import { CLERGY } from "../src/data/clergy";
import { DONATION_PROJECTS, FORMATION_LINKS } from "../src/data/collections";
import { COMMUNITIES } from "../src/data/communities";
import { ARTICLES } from "../src/data/content";
import { FAQ_ITEMS } from "../src/data/faq";
import { GLOSSARY } from "../src/data/glossary";
import { LATEST_EVENT_ARTICLE, LATEST_FEATURED_VIDEO, LATEST_SIDE_VIDEOS } from "../src/data/latestEvents";
import { LITURGY_RITES, LITURGY_TOPICS } from "../src/data/liturgy";
import { MISSION_PATHS, MISSION_TOPICS } from "../src/data/missions";
import {
  FIND_CHURCH_LINK,
  FOOTER_INSTITUTIONAL,
  FOOTER_LEARN,
  FOOTER_LEGAL,
  MAIN_NAV,
  START_HERE_LINK,
  SUPPORT_LINK,
} from "../src/data/navigation";
import { FEATURED_SACRAMENTS, SACRAMENT_PATHS, SACRAMENT_TOPICS } from "../src/data/sacraments";
import { SITE, SITE_CONTACT } from "../src/data/site";
import { PRODUCTS, STORE_CATEGORIES, STORE_WHATSAPP } from "../src/data/store";
import { FEATURED_VIDEO, HISTORY_VIDEOS } from "../src/data/videos";
import type {
  CatalogEntry,
  ClergyMember,
  CommunityItem,
  DynamicPage,
  FaqEntry,
  GeneralSiteSettings,
  GlossaryEntry,
  HomePageContent,
  HubsContent,
  LiturgicalContent,
  MenuItem,
  PublicBootstrap,
  StoreCategoryItem,
  StoreProductItem,
} from "../src/types/cms";

export const INITIAL_GENERAL_SETTINGS: GeneralSiteSettings = {
  name: SITE.name,
  shortName: SITE.shortName,
  synod: SITE.synod,
  motto: SITE.motto,
  year: SITE.year,
  portalName: SITE.portalName,
  tabTitle: SITE.tabTitle,
  homeTitle: SITE.homeTitle,
  homeHeadline: SITE.homeHeadline,
  homeSubheadline: SITE.homeSubheadline,
  homeDescription: SITE.homeDescription,
  logo: SITE.logo,
  ogImage: SITE.ogImage,
  heroImage: "/media/hero-iconostase.webp",
  heroImageFallback: "/media/hero-iconostase.jpg",
  heroLead:
    "O lugar para entender a fé ortodoxa em português: o que é a Igreja Ortodoxa, a Divina Liturgia, os Santos, os ícones, o jejum e onde encontrar uma comunidade no Brasil.",
  heroPrimaryCtaLabel: "O que é a Igreja Ortodoxa",
  heroPrimaryCtaHref: "/ortodoxia/o-que-e-a-ortodoxia",
  heroSecondaryCtaLabel: "Encontrar uma comunidade",
  heroSecondaryCtaHref: "/comunidades",
  themeColor: SITE.themeColor,
  monasteryPhone: SITE_CONTACT.monasteryPhone,
  monasteryWhatsapp: SITE_CONTACT.monasteryWhatsapp,
  monasteryAddress: SITE_CONTACT.monasteryAddress,
  vocationalEmail: SITE_CONTACT.vocationalEmail,
  storeWhatsapp: STORE_WHATSAPP,
  storeKicker: "Lojinha da Igreja",
  storeTitle: "Leituras e objetos para a vida de fé",
  storeSubtitle:
    "Os livros do Padre Kelmon e o komboskini, a corda de oração dos monges ortodoxos. Escolha, monte o seu carrinho e finalize o pedido direto pelo WhatsApp com a nossa equipe.",
  storePixKey: "",
  footerDescription:
    "Portal institucional de fé, liturgia, história e comunidades da Igreja Ortodoxa Grega no Brasil.",
  supportCardKicker: "Apoie a Igreja",
  supportCardTitle: "Sustente a vida litúrgica e missionária.",
  supportCardDescription:
    "Espaço institucional para manutenção, obras, evangelização e formação. Dados bancários serão publicados somente quando oficiais.",
  supportCardButtonLabel: "Apoie a Igreja",
  supportCardButtonHref: "/doacoes",
  contactCardKicker: "Contato",
  contactCardTitle: "Fale com uma comunidade.",
  contactCardDescription: `Telefone do Mosteiro de São Basílio: ${SITE_CONTACT.monasteryPhone}. Pedidos de oração passam por moderação.`,
  pastoralKicker: "O Senhor chama",
  pastoralTitle: "Pastoral Vocacional",
  pastoralHeadline: "Você já pensou em dedicar sua vida a Deus servindo aos irmãos?",
  pastoralDescription:
    "Não é preciso ter todas as respostas. Se o coração se inquieta, a Igreja escuta, discerne e acompanha cada vocação sob o amparo da Santíssima Theotokos.",
  pastoralBgImage: SITE.heroImage,
  pastoralItems: [
    {
      title: "Missionário ortodoxo",
      text: "Leve o Evangelho e a Tradição Apostólica a quem ainda não encontrou a Igreja.",
    },
    {
      title: "Monge",
      text: "Entregue os dias à oração, ao silêncio e à vida comum no mosteiro.",
    },
    {
      title: "Padre",
      text: "Celebre a Divina Liturgia e caminhe com o povo que Deus lhe confiar.",
    },
  ],
};

export const INITIAL_HOME_CONTENT: HomePageContent = {
  shortcuts: [
    {
      href: "/igreja",
      label: "Conheça a Igreja",
      description: "Fé apostólica, história e a vida da Associação Theotokos.",
      icon: "book",
    },
    {
      href: "/comunidades",
      label: "Encontre uma comunidade",
      description: "Mosteiro em Nova Iguaçu e comunidades em São Paulo e no Rio de Janeiro.",
      icon: "church",
    },
    {
      href: "/calendario",
      label: "Calendário litúrgico",
      description: "Páscoa, Teofania, jejuns e o ritmo do ano da Igreja.",
      icon: "calendar",
    },
    {
      href: "/videos",
      label: "Vídeos e homilias",
      description: "Homilias, liturgia e catequese, quando o acervo oficial for publicado.",
      icon: "video",
    },
    {
      href: "/formacao",
      label: "Formação e biblioteca",
      description: "Textos e materiais autorizados para estudar a fé ortodoxa.",
      icon: "library",
    },
    {
      href: "/doacoes",
      label: "Apoie a Igreja",
      description: "Sustente a liturgia, as obras e a missão das comunidades.",
      icon: "heart",
    },
  ],
  firstVisitKicker: "Primeira vez aqui?",
  firstVisitTitle: "É sua primeira vez conhecendo a Igreja Ortodoxa?",
  firstVisitDescription:
    "Visitantes são bem-vindos. Não é preciso saber grego nem memorizar o ofício. Basta chegar com respeito, observar e deixar a liturgia ensinar.",
  firstVisitCtaLabel: "Comece aqui",
  firstVisitCtaHref: "/primeira-visita",
  firstVisitCards: [
    {
      title: "Quem pode visitar",
      text: "Todos. A Santa Comunhão é reservada aos fiéis ortodoxos preparados.",
    },
    {
      title: "O que esperar",
      text: "Canto, ícones, incenso e uma liturgia que costuma durar de uma hora e meia a duas horas.",
    },
    {
      title: "Como se portar",
      text: "Roupa recatada, silêncio, chegar alguns minutos antes e cumprimentar o sacerdote ao final.",
    },
  ],
  eparquiaKicker: "Eparquia",
  eparquiaTitle: "Homens a serviço da Igreja.",
  eparquiaVideo: "/videos/igreja-ortodoxa.mp4",
  eparquiaCards: [
    {
      slug: "dom-leontios",
      title: "Dom Leontios",
      image: "/media/card-dom-leontios.jpg",
      imageClass: "object-cover object-[center_18%]",
    },
    {
      slug: "dom-eugenios-de-atenas",
      title: "Dom Eugenios de Atenas",
      image: "/media/card-dom-eugenios.jpg",
      imageClass: "object-cover object-center",
    },
    {
      slug: "padre-kelmon-luis",
      title: "Padre Kelmon",
      image: "/media/padre-kelmon-luis.jpg",
      imageClass: "object-cover object-[center_20%]",
    },
    {
      slug: "padre-joao-damasceno",
      title: "Padre João Damasceno",
      image: "/media/padre-joao-damasceno.jpg",
      imageClass: "object-cover object-top",
    },
  ],
  hierarchyKicker: "No Brasil e no mundo",
  hierarchyTitle: "Igreja Ortodoxa Grega",
  hierarchyCards: [
    {
      slug: "dom-leontios",
      title: "Dom Leontios",
      kicker: "Arcebispo Metropolita da América do Sul",
      image: "/media/card-dom-leontios.jpg",
      imageClass: "object-cover object-[center_18%]",
      meta: "Arcebispo Metropolita da América do Sul",
      body: "Sua Eminência Dom Leontios de Noronha e Valdigem, Arcebispo Metropolita da América do Sul, pastoreia a Igreja no Brasil e na América Latina com fidelidade à Tradição Apostólica, ao Velho Calendário e à comunhão com o Santo Sínodo.",
    },
    {
      slug: "dom-eugenios-de-atenas",
      title: "Dom Eugenios de Atenas",
      kicker: "Santo Sínodo de Atenas",
      image: "/media/card-dom-eugenios.jpg",
      imageClass: "object-cover object-center",
      meta: "Primaz · Santo Sínodo",
      body: "O Santo Sínodo presidido por Sua Beatitude Eugenios de Atenas constitui a autoridade suprema da Igreja Ortodoxa Grega G.O.C., exercendo a responsabilidade de preservar a integridade da fé ortodoxa, a sucessão apostólica e a sagrada tradição recebida dos Santos Apóstolos, dos Santos Padres e dos Santos Concílios da Igreja.",
    },
    {
      slug: "padre-kelmon-luis",
      title: "Padre Kelmon",
      kicker: "Eparquia de São Paulo",
      image: "/media/padre-kelmon-luis.jpg",
      imageClass: "object-cover object-[center_20%]",
      meta: "Nascimento: 21/10/1976 · Ordenação: 02/08/2015",
      body: "Padre Kelmon nasceu em Salvador, na Bahia, em 1976. Há mais de 30 anos vive a fé no dia a dia: formação, pastoral e o debate público. Começou na juventude, na Legião de Maria. Depois estudou Filosofia, Teologia e Pedagogia e atuou em missões e ações humanitárias.",
    },
  ],
  latestEventArticle: { ...LATEST_EVENT_ARTICLE },
  latestFeaturedVideo: { ...LATEST_FEATURED_VIDEO },
  latestSideVideos: LATEST_SIDE_VIDEOS.map((v) => ({ ...v })),
  galleryFeaturedVideo: FEATURED_VIDEO,
  galleryHistoryVideos: HISTORY_VIDEOS.map((v, i) => ({ src: v.src, label: `História ${i + 1}` })),
  quemSomosIntro: {
    kicker: "Quem somos",
    titleLine1: "Associação",
    titleLine2: "Theotokos",
    lead: "A Associação Theotokos apresenta a fé apostólica, a Divina Liturgia e a vida das comunidades em comunhão com o Santo Sínodo de Eugenio de Atenas. G.O.C. refere-se aos Cristãos Ortodoxos Genuínos, na tradição velho-calendarista grega.",
    paragraphs: [
      "Confessamos a Igreja una, santa, católica e apostólica; honramos os Santos Ícones, o jejum e o calendário patrístico. A presença ortodoxa no Brasil cresceu por missões, mosteiros, paróquias e o testemunho de clérigos e fiéis.",
      "Há comunidades, missões e o Mosteiro de São Basílio em Marapicu, Nova Iguaçu, com núcleos pastorais em São Paulo e no Rio de Janeiro.",
    ],
    highlightPrefix: "Caminhamos sob a proteção e intercessão da Santíssima",
    highlightStrong: "Theotokos.",
    image: "/media/igreja-ortodoxa-grega-no-brasil.jpg",
    imageAlt: "Associação Theotokos, Santo Sínodo de Eugenios de Atenas, Ortodoxia do Velho Calendário",
  },
  founderSection: {
    kicker: "Fundador",
    name: "Padre Kelmon Luís",
    accent: "fundador da Ordem",
    image: "/media/padre-kelmon-fundador.png",
    imageAlt: "Padre Kelmon Luís, fundador da Ordem de São José",
    cutout: true,
    lead: "A Ordem de São José foi fundada pelo Padre Kelmon Luís, presbítero da Eparquia de São Paulo.",
    paragraphs: [
      "Inspirado em São José, guarda do Menino Jesus e da Santíssima Theotokos, o Padre Kelmon reuniu leigos e fiéis dispostos a servir com silêncio, trabalho e fidelidade: proteger a Igreja, a família e os mais frágeis.",
      "Sua caminhada de fé, formação e missão está contada na página de perfil, com a galeria «Minha história em fotos».",
    ],
    quoteLead: "São José, homem justo,",
    quote: "rogai por nós.",
    profileHref: "/igreja/hierarquia/padre-kelmon-luis",
    profileLabel: "Conhecer o Padre Kelmon",
  },
  abbotSection: {
    id: "mosteiro-destaque",
    pagePath: "/mosteiro",
    position: "top",
    kicker: "Fundador",
    name: "Padre Kelmon Luís",
    accent: "fundador da Associação Theotokos",
    image: "/media/padre-kelmon-fundador.png",
    imageAlt: "Padre Kelmon Luís, fundador da Associação Theotokos",
    cutout: true,
    lead: "A Associação Theotokos foi fundada pelo Padre Kelmon Luís, presbítero Ortodoxo.",
    paragraphs: [
      "Inspirado em São José, guarda do Menino Jesus e da Santíssima Theotokos, o Padre Kelmon reuniu leigos e fiéis dispostos a servir com silêncio, trabalho e fidelidade: proteger a Igreja, a família e os mais frágeis.",
      "Sua caminhada de fé, formação e missão está contada na página de perfil, com a galeria «Minha história em fotos».",
    ],
    quoteLead: "Santa Mãe de Deus,",
    quote: "rogai por nós.",
    profileHref: "/igreja/hierarquia/padre-kelmon-luis",
    profileLabel: "Conhecer o Padre Kelmon",
  },
  featuredBlocks: [
    {
      id: "mosteiro-destaque",
      pagePath: "/mosteiro",
      position: "top",
      kicker: "Fundador",
      name: "Padre Kelmon Luís",
      accent: "fundador da Associação Theotokos",
      image: "/media/padre-kelmon-fundador.png",
      imageAlt: "Padre Kelmon Luís, fundador da Associação Theotokos",
      cutout: true,
      lead: "A Associação Theotokos foi fundada pelo Padre Kelmon Luís, presbítero Ortodoxo.",
      paragraphs: [
        "Inspirado em São José, guarda do Menino Jesus e da Santíssima Theotokos, o Padre Kelmon reuniu leigos e fiéis dispostos a servir com silêncio, trabalho e fidelidade: proteger a Igreja, a família e os mais frágeis.",
        "Sua caminhada de fé, formação e missão está contada na página de perfil, com a galeria «Minha história em fotos».",
      ],
      quoteLead: "Santa Mãe de Deus,",
      quote: "rogai por nós.",
      profileHref: "/igreja/hierarquia/padre-kelmon-luis",
      profileLabel: "Conhecer o Padre Kelmon",
    },
    {
      id: "ordem-destaque",
      pagePath: "/ordem-de-sao-jose",
      position: "top",
      kicker: "Fundador",
      name: "Padre Kelmon Luís",
      accent: "fundador da Ordem",
      image: "/media/padre-kelmon-fundador.png",
      imageAlt: "Padre Kelmon Luís, fundador da Ordem de São José",
      cutout: true,
      lead: "A Ordem de São José foi fundada pelo Padre Kelmon Luís, presbítero da Eparquia de São Paulo.",
      paragraphs: [
        "Inspirado em São José, guarda do Menino Jesus e da Santíssima Theotokos, o Padre Kelmon reuniu leigos e fiéis dispostos a servir com silêncio, trabalho e fidelidade: proteger a Igreja, a família e os mais frágeis.",
        "Sua caminhada de fé, formação e missão está contada na página de perfil, com a galeria «Minha história em fotos».",
      ],
      quoteLead: "São José, homem justo,",
      quote: "rogai por nós.",
      profileHref: "/igreja/hierarquia/padre-kelmon-luis",
      profileLabel: "Conhecer o Padre Kelmon",
    },
  ],
  donationsKicker: "Apoie a Igreja",
  donationsTitle: "Sustente a vida da Igreja",
  donationsIntro:
    "Espaço institucional para apoio à manutenção, às obras, à evangelização e à formação. Dados bancários e PIX só serão publicados quando oficiais.",
  donationsNotice:
    "PIX, dados bancários e doação recorrente ainda não foram publicados pela Secretaria da Igreja. Este espaço está pronto para recebê-los.",
  donationsPixKey: "",
  donationsProjects: DONATION_PROJECTS.map((p) => ({ ...p })),
};

export const INITIAL_HUBS_CONTENT: HubsContent = {
  igreja: {
    kicker: "Igreja",
    title: "Igreja Ortodoxa Grega no Brasil",
    intro:
      "Arcebispos, mosteiros, paróquias, sacramentos, pastorais e a Ordem de São José — a vida institucional da Associação Theotokos.",
    items: [
      { href: "/arcebispos", title: "Arcebispos", text: "O primaz do Santo Sínodo e o Arcebispo Metropolita da América do Sul." },
      { href: "/mosteiro", title: "Mosteiros", text: "O Mosteiro de São Basílio, casa de oração em Nova Iguaçu." },
      { href: "/paroquias", title: "Paróquias", text: "Encontre uma comunidade por estado, cidade ou sacerdote." },
      { href: "/sacramentos", title: "Sacramentos", text: "Os Santos Mistérios da Igreja Ortodoxa." },
      { href: "/pastorais", title: "Pastorais", text: "Acolhida, família, enfermos, formação e Pastoral Política." },
      { href: "/ordem-de-sao-jose", title: "Ordem de São José", text: "Serviço laical inspirado em São José." },
    ],
  },
  ortodoxia: {
    kicker: "Ortodoxia",
    title: "Conheça a fé ortodoxa",
    intro:
      "O que é a Igreja Ortodoxa, a Divina Liturgia, os ícones, os Santos Mistérios, os santos, o jejum e a oração.",
    items: [
      { href: "/ortodoxia/o-que-e-a-ortodoxia", title: "O que é a Ortodoxia?", text: "Guia essencial da fé apostólica em português." },
      { href: "/liturgia", title: "Liturgia", text: "O coração da vida ortodoxa." },
      { href: "/ortodoxia/icones", title: "Ícones", text: "Teologia visível da Encarnação." },
      { href: "/ortodoxia/sacramentos", title: "Sacramentos / Mistérios", text: "Batismo, Crisma, Eucaristia e os demais Mistérios." },
      { href: "/ortodoxia/santos", title: "Santos", text: "A nuvem de testemunhas e a Theotokos." },
      { href: "/ortodoxia/jejum", title: "Jejum", text: "A ascese da Igreja ao longo do ano." },
      { href: "/ortodoxia/oracao", title: "Oração", text: "A Oração de Jesus e a vida de oração." },
      { href: "/ortodoxia/catolica-e-ortodoxa", title: "Católica e Ortodoxa", text: "Diferenças e o que há em comum, com respeito." },
    ],
  },
  privacyIntro: "Como este portal trata informações pessoais, de acordo com o funcionamento atual do site.",
  privacySections: [
    {
      title: "Quem é responsável",
      body: [`Este portal institucional é publicado em nome da ${SITE.name}.`],
    },
    {
      title: "Dados que o site pode receber",
      body: [
        "A página de pedidos de oração solicita nome, cidade e a intenção. O envio fica registrado com segurança no sistema do portal para moderação pastoral. Não há publicação automática do pedido.",
        `O formulário da Pastoral Vocacional, presente no portal, solicita nome, WhatsApp, telefone, e-mail e mensagem. O envio é registrado no painel pastoral e pode ser encaminhado ao endereço ${SITE_CONTACT.vocationalEmail}.`,
      ],
    },
    {
      title: "Cookies e medição",
      body: [
        "O Google Analytics 4 só é carregado se um identificador oficial for configurado no ambiente de publicação. Não utilizamos identificadores fictícios.",
      ],
    },
    {
      title: "Contato",
      body: [
        "Para questões sobre dados, utilize os contatos oficiais da página de contato, em especial o Mosteiro de São Basílio.",
      ],
    },
  ],
  termsIntro: "Condições de uso do portal institucional da Associação Theotokos.",
  termsSections: [
    {
      title: "Finalidade",
      body: [
        "O site destina-se à informação institucional, à formação da fé e à indicação de comunidades. Conteúdo oficial e conteúdo editorial devem ser distinguidos.",
      ],
    },
    {
      title: "Conteúdo",
      body: [
        "Textos, imagens e marcas da Igreja permanecem sob a responsabilidade da instituição. Não reproduza materiais litúrgicos ou fotografias sem autorização.",
      ],
    },
    {
      title: "Limitação",
      body: [
        "Informações de horários, endereços e contatos devem ser confirmadas com a comunidade local. O portal não substitui o acompanhamento pastoral.",
      ],
    },
  ],
};

export const INITIAL_LITURGICAL_CONTENT: LiturgicalContent = {
  liturgyHero: {
    kicker: "O coração da Igreja",
    title: "Divina Liturgia",
    intro:
      "A celebração eucarística ortodoxa: os formulários clássicos do rito bizantino, o rito de Jerusalém e o sentido de cada momento no templo.",
  },
  liturgyRites: LITURGY_RITES.map((r) => ({ ...r, body: [...r.body] })),
  liturgyTopics: LITURGY_TOPICS.map((t) => ({ ...t, body: [...t.body] })),
  catechesisHero: {
    kicker: "Caminho na fé",
    title: "Catequese",
    intro: "Iniciação à vida ortodoxa: oração, doutrina, Batismo, Crisma, Eucaristia e pertencimento comunitário.",
  },
  catechesisPaths: CATECHESIS_PATHS.map((p) => ({ ...p, body: [...p.body] })),
  catechesisTopics: CATECHESIS_TOPICS.map((t) => ({ ...t, body: [...t.body] })),
  missionsHero: {
    kicker: "Ide e fazei discípulos",
    title: "Missões Ortodoxas",
    intro:
      "Anunciar Cristo, plantar comunidades, apoiar a catequese e acolher quem busca a fé apostólica no Brasil.",
  },
  missionsPaths: MISSION_PATHS.map((p) => ({ ...p, body: [...p.body] })),
  missionsTopics: MISSION_TOPICS.map((t) => ({ ...t, body: [...t.body] })),
  sacramentsHero: {
    kicker: "Os Santos Mistérios",
    title: "Sacramentos",
    intro:
      "Os sete Santos Mistérios pelos quais a graça de Cristo santifica toda a vida humana na Igreja Ortodoxa.",
  },
  featuredSacraments: FEATURED_SACRAMENTS.map((s) => ({
    ...s,
    slides: s.slides ? s.slides.map((sl) => ({ ...sl })) : undefined,
    body: [...s.body],
  })),
  sacramentPaths: SACRAMENT_PATHS.map((p) => ({ ...p, body: [...p.body] })),
  sacramentTopics: SACRAMENT_TOPICS.map((t) => ({ ...t, body: [...t.body] })),
  calendarNote: LITURGICAL_NOTE,
  majorFeasts: MAJOR_FEASTS.map((f) => ({ ...f })),
  liturgicalFasts: LITURGICAL_FASTS.map((f) => ({ ...f })),
};

export function createInitialMenus(): MenuItem[] {
  let id = 1;
  const items: MenuItem[] = [];

  MAIN_NAV.forEach((item, idx) => {
    items.push({
      id: id++,
      location: "header",
      parentId: null,
      label: item.label,
      href: item.href,
      icon: item.icon,
      openInNewTab: false,
      sortOrder: idx + 1,
      visible: true,
    });
  });

  FOOTER_INSTITUTIONAL.forEach((item, idx) => {
    items.push({
      id: id++,
      location: "footer_institutional",
      parentId: null,
      label: item.label,
      href: item.href,
      icon: item.icon || "church",
      openInNewTab: false,
      sortOrder: idx + 1,
      visible: true,
    });
  });

  FOOTER_LEARN.forEach((item, idx) => {
    items.push({
      id: id++,
      location: "footer_learn",
      parentId: null,
      label: item.label,
      href: item.href,
      icon: item.icon || "book",
      openInNewTab: false,
      sortOrder: idx + 1,
      visible: true,
    });
  });

  FOOTER_LEGAL.forEach((item, idx) => {
    items.push({
      id: id++,
      location: "footer_legal",
      parentId: null,
      label: item.label,
      href: item.href,
      icon: "book",
      openInNewTab: false,
      sortOrder: idx + 1,
      visible: true,
    });
  });

  [
    { ...START_HERE_LINK, icon: "door" },
    { ...SUPPORT_LINK, icon: "heart" },
    { ...FIND_CHURCH_LINK, icon: "parish" },
  ].forEach((item, idx) => {
    items.push({
      id: id++,
      location: "mobile_cta",
      parentId: null,
      label: item.label,
      href: item.href,
      icon: item.icon,
      openInNewTab: false,
      sortOrder: idx + 1,
      visible: true,
    });
  });

  return items;
}

export function createInitialPages(): DynamicPage[] {
  return ARTICLES.map((art, idx) => ({
    id: idx + 1,
    path: art.path,
    kicker: art.kicker,
    title: art.title,
    intro: art.intro,
    description: art.description || art.intro,
    coverImage: "",
    category: art.path.startsWith("/ortodoxia")
      ? "ortodoxia"
      : art.path.startsWith("/formacao")
        ? "formacao"
        : "institucional",
    sections: art.sections.map((s) => ({ title: s.title, body: [...s.body] })),
    related: art.related ? [...art.related] : [],
    published: true,
    sortOrder: idx + 1,
  }));
}

export function createInitialClergy(): ClergyMember[] {
  return CLERGY.map((p, idx) => ({
    id: idx + 1,
    slug: p.slug,
    name: p.name,
    role: p.role,
    category: p.category,
    image: p.image,
    summary: p.summary,
    facts: p.facts.map((f) => ({ ...f })),
    sections: p.sections.map((s) => ({ title: s.title, body: [...s.body] })),
    gallery: p.gallery ? [...p.gallery] : [],
    timeline: p.timeline
      ? p.timeline.map((t) => ({ period: t.period, title: t.title, text: t.text, photos: [...t.photos] }))
      : [],
    sortOrder: idx + 1,
    visible: true,
  }));
}

export function createInitialCommunities(): CommunityItem[] {
  return COMMUNITIES.map((c, idx) => ({
    id: idx + 1,
    slug: c.slug,
    name: c.name,
    city: c.city,
    state: c.state,
    stateName: c.stateName,
    address: c.address || "",
    cep: c.cep || "",
    phone: c.phone || "",
    whatsapp: c.whatsapp || "",
    email: c.email || "",
    clergy: c.clergy || "",
    clergyHref: c.clergyHref || "",
    patron: c.patron || "",
    scheduleNote: c.scheduleNote || "",
    photos: c.photos ? [...c.photos] : [],
    mapsQuery: c.mapsQuery || "",
    summary: c.summary,
    pendingOfficial: c.pendingOfficial ? [...c.pendingOfficial] : [],
    sortOrder: idx + 1,
    visible: true,
  }));
}

export function createInitialCatalog(): CatalogEntry[] {
  return FORMATION_LINKS.map((item, idx) => ({
    id: idx + 1,
    kind: "formation",
    slug: item.slug,
    category: item.category,
    title: item.title,
    summary: item.summary,
    body: [],
    href: item.href,
    image: item.image || "",
    eventDate: item.date || "",
    author: item.author || "",
    youtubeId: item.youtubeId || "",
    fileUrl: "",
    featured: idx < 4,
    sortOrder: idx + 1,
    visible: true,
  }));
}

export function createInitialFaq(): FaqEntry[] {
  return FAQ_ITEMS.map((item, idx) => ({
    id: idx + 1,
    question: item.question,
    answer: item.answer,
    href: item.href || "",
    sortOrder: idx + 1,
    visible: true,
  }));
}

export function createInitialGlossary(): GlossaryEntry[] {
  return GLOSSARY.map((item, idx) => ({
    id: idx + 1,
    term: item.term,
    definition: item.definition,
    href: item.href || "",
    sortOrder: idx + 1,
    visible: true,
  }));
}

export function createInitialStoreCategories(): StoreCategoryItem[] {
  return STORE_CATEGORIES.filter((c) => c.id !== "todos").map((c, idx) => ({
    id: idx + 1,
    slug: c.id,
    label: c.label,
    sortOrder: idx + 1,
  }));
}

export function createInitialStoreProducts(): StoreProductItem[] {
  return PRODUCTS.map((p, idx) => ({
    id: idx + 1,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    category: p.category,
    badge: p.badge || "",
    image: p.image,
    price: p.price ?? null,
    summary: p.summary,
    description: [...p.description],
    details: p.details.map((d) => ({ ...d })),
    active: true,
    sortOrder: idx + 1,
  }));
}

export function createInitialPublicBootstrap(): PublicBootstrap {
  return {
    general: structuredClone(INITIAL_GENERAL_SETTINGS),
    home: structuredClone(INITIAL_HOME_CONTENT),
    hubs: structuredClone(INITIAL_HUBS_CONTENT),
    liturgical: structuredClone(INITIAL_LITURGICAL_CONTENT),
    menus: createInitialMenus(),
    pages: createInitialPages(),
    clergy: createInitialClergy(),
    communities: createInitialCommunities(),
    catalog: createInitialCatalog(),
    faq: createInitialFaq(),
    glossary: createInitialGlossary(),
    storeCategories: createInitialStoreCategories(),
    products: createInitialStoreProducts(),
  };
}
