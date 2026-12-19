export type UserRole = "admin" | "editor" | "lojista";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  userId: number | null;
  userName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export type MenuLocation =
  | "header"
  | "footer_institutional"
  | "footer_learn"
  | "footer_legal"
  | "mobile_cta";

export interface MenuItem {
  id: number;
  location: MenuLocation;
  parentId: number | null;
  label: string;
  href: string;
  icon: string;
  openInNewTab: boolean;
  sortOrder: number;
  visible: boolean;
}

export interface PageSection {
  title: string;
  body: string[];
  image?: string;
}

export interface DynamicPage {
  id: number;
  path: string;
  kicker: string;
  title: string;
  intro: string;
  description: string;
  coverImage: string;
  category: string;
  sections: PageSection[];
  related: string[];
  published: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface GeneralSiteSettings {
  name: string;
  shortName: string;
  synod: string;
  motto: string;
  year: number;
  portalName: string;
  tabTitle: string;
  homeTitle: string;
  homeHeadline: string;
  homeSubheadline: string;
  homeDescription: string;
  logo: string;
  ogImage: string;
  heroImage: string;
  heroImageFallback: string;
  heroLead: string;
  heroPrimaryCtaLabel: string;
  heroPrimaryCtaHref: string;
  heroSecondaryCtaLabel: string;
  heroSecondaryCtaHref: string;
  themeColor: string;
  monasteryPhone: string;
  monasteryWhatsapp: string;
  monasteryAddress: string;
  vocationalEmail: string;
  storeWhatsapp: string;
  storeTitle: string;
  storeKicker: string;
  storeSubtitle: string;
  storePixKey: string;
  footerDescription: string;
  supportCardKicker: string;
  supportCardTitle: string;
  supportCardDescription: string;
  supportCardButtonLabel: string;
  supportCardButtonHref: string;
  contactCardKicker: string;
  contactCardTitle: string;
  contactCardDescription: string;
  pastoralKicker: string;
  pastoralTitle: string;
  pastoralHeadline: string;
  pastoralDescription: string;
  pastoralBgImage: string;
  pastoralItems: { title: string; text: string }[];
}

export interface HomeShortcut {
  href: string;
  label: string;
  description: string;
  icon: "book" | "church" | "calendar" | "video" | "library" | "heart";
}

export interface EparquiaHomeCard {
  slug: string;
  title: string;
  image: string;
  imageClass: string;
}

export interface HierarchyNewsCard {
  slug: string;
  title: string;
  kicker: string;
  image: string;
  imageClass: string;
  meta: string;
  body: string;
}

export interface FeaturedPersonBlock {
  id?: string;
  pagePath?: string;
  position?: "top" | "bottom";
  kicker: string;
  name: string;
  accent: string;
  image: string;
  imageAlt: string;
  cutout: boolean;
  lead: string;
  paragraphs: string[];
  quoteLead: string;
  quote: string;
  profileHref: string;
  profileLabel: string;
}

export interface HomePageContent {
  shortcuts: HomeShortcut[];
  firstVisitKicker: string;
  firstVisitTitle: string;
  firstVisitDescription: string;
  firstVisitCtaLabel: string;
  firstVisitCtaHref: string;
  firstVisitCards: { title: string; text: string }[];
  eparquiaKicker: string;
  eparquiaTitle: string;
  eparquiaVideo: string;
  eparquiaCards: EparquiaHomeCard[];
  hierarchyKicker: string;
  hierarchyTitle: string;
  hierarchyCards: HierarchyNewsCard[];
  latestEventArticle: {
    title: string;
    summary: string;
    href: string;
    source: string;
    author: string;
    date: string;
  };
  latestFeaturedVideo: { src: string; poster: string; label: string };
  latestSideVideos: { src: string; poster: string; label: string }[];
  galleryFeaturedVideo: string;
  galleryHistoryVideos: { src: string; label?: string }[];
  quemSomosIntro: {
    kicker: string;
    titleLine1: string;
    titleLine2: string;
    lead: string;
    paragraphs: string[];
    highlightPrefix: string;
    highlightStrong: string;
    image: string;
    imageAlt: string;
  };
  founderSection: FeaturedPersonBlock;
  abbotSection: FeaturedPersonBlock;
  featuredBlocks?: FeaturedPersonBlock[];
  knowOrthodoxy?: {
    kicker: string;
    title: string;
    topics: { href: string; title: string }[];
    celebrationsKicker: string;
    celebrationsTitle: string;
    celebrationsDescription: string;
    nextBoxKicker: string;
    nextBoxTitle: string;
    nextBoxDescription: string;
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
  };
  donationsKicker: string;
  donationsTitle: string;
  donationsIntro: string;
  donationsNotice: string;
  donationsPixKey: string;
  donationsProjects: { title: string; text: string }[];
}

export interface HubLinkItem {
  href: string;
  title: string;
  text: string;
}

export interface HubsContent {
  igreja: {
    kicker: string;
    title: string;
    intro: string;
    items: HubLinkItem[];
  };
  ortodoxia: {
    kicker: string;
    title: string;
    intro: string;
    items: HubLinkItem[];
  };
  privacyIntro: string;
  privacySections: { title: string; body: string[] }[];
  termsIntro: string;
  termsSections: { title: string; body: string[] }[];
}

export interface LiturgicalCardItem {
  slug: string;
  kicker: string;
  title: string;
  summary: string;
  image: string;
  imageClass?: string;
  body: string[];
}

export interface LiturgicalTopicItem {
  slug: string;
  title: string;
  summary: string;
  greek?: string;
  icon: string;
  body: string[];
}

export interface FeaturedSacramentItem {
  slug: string;
  title: string;
  kicker: string;
  summary: string;
  video?: string;
  youtube?: string;
  poster: string;
  slides?: { src: string; alt: string; credit: string; href: string; position?: string }[];
  body: string[];
}

export interface LiturgicalContent {
  liturgyHero: { kicker: string; title: string; intro: string };
  liturgyRites: LiturgicalCardItem[];
  liturgyTopics: LiturgicalTopicItem[];
  catechesisHero: { kicker: string; title: string; intro: string };
  catechesisPaths: LiturgicalCardItem[];
  catechesisTopics: LiturgicalTopicItem[];
  missionsHero: { kicker: string; title: string; intro: string };
  missionsPaths: LiturgicalCardItem[];
  missionsTopics: LiturgicalTopicItem[];
  sacramentsHero: { kicker: string; title: string; intro: string };
  featuredSacraments: FeaturedSacramentItem[];
  sacramentPaths: LiturgicalCardItem[];
  sacramentTopics: LiturgicalTopicItem[];
  calendarNote: string;
  majorFeasts: { name: string; description: string }[];
  liturgicalFasts: { name: string; description: string }[];
}

export type ClergyCategory =
  | "arcebispo"
  | "presbitero"
  | "sacerdote-monge"
  | "sacerdote-casado"
  | "monastico"
  | "seminarista";

export interface ClergyTimelineEra {
  period: string;
  title: string;
  text: string;
  photos: string[];
}

export interface ClergyMember {
  id: number;
  slug: string;
  name: string;
  role: string;
  category: ClergyCategory;
  image: string;
  summary: string;
  facts: { label: string; value: string }[];
  sections: { title: string; body: string[] }[];
  gallery: string[];
  timeline: ClergyTimelineEra[];
  sortOrder: number;
  visible: boolean;
}

export interface CommunityItem {
  id: number;
  slug: string;
  name: string;
  city: string;
  state: string;
  stateName: string;
  address: string;
  cep: string;
  phone: string;
  whatsapp: string;
  email: string;
  clergy: string;
  clergyHref: string;
  patron: string;
  scheduleNote: string;
  photos: string[];
  mapsQuery: string;
  summary: string;
  pendingOfficial: string[];
  sortOrder: number;
  visible: boolean;
}

export type CatalogKind = "news" | "event" | "video" | "library" | "formation";

export interface CatalogEntry {
  id: number;
  kind: CatalogKind;
  slug: string;
  category: string;
  title: string;
  summary: string;
  body: string[];
  href: string;
  image: string;
  eventDate: string;
  author: string;
  youtubeId: string;
  fileUrl: string;
  featured: boolean;
  sortOrder: number;
  visible: boolean;
}

export interface FaqEntry {
  id: number;
  question: string;
  answer: string;
  href: string;
  sortOrder: number;
  visible: boolean;
}

export interface GlossaryEntry {
  id: number;
  term: string;
  definition: string;
  href: string;
  sortOrder: number;
  visible: boolean;
}

export interface StoreCategoryItem {
  id: number;
  slug: string;
  label: string;
  sortOrder: number;
}

export interface StoreProductItem {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  badge: string;
  image: string;
  price: number | null;
  summary: string;
  description: string[];
  details: { label: string; value: string }[];
  active: boolean;
  sortOrder: number;
}

export interface PrayerRequestItem {
  id: number;
  name: string;
  city: string;
  request: string;
  publicId: boolean;
  status: "pending" | "prayed" | "approved" | "archived";
  createdAt: string;
}

export interface VocationalMessageItem {
  id: number;
  name: string;
  whatsapp: string;
  phone: string;
  email: string;
  message: string;
  status: "unread" | "read" | "replied" | "archived";
  createdAt: string;
}

export interface PublicBootstrap {
  general: GeneralSiteSettings;
  home: HomePageContent;
  hubs: HubsContent;
  liturgical: LiturgicalContent;
  menus: MenuItem[];
  pages: DynamicPage[];
  clergy: ClergyMember[];
  communities: CommunityItem[];
  catalog: CatalogEntry[];
  faq: FaqEntry[];
  glossary: GlossaryEntry[];
  storeCategories: StoreCategoryItem[];
  products: StoreProductItem[];
}
