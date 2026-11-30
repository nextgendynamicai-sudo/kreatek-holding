export type SubscriptionPlanId = 'digital' | 'fisico';

export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'pending_payment';

export type CourseCategory =
  | 'Negocios'
  | 'Tecnología / IA'
  | 'Marketing'
  | 'Habilidades Blandas'
  | 'Finanzas';

export type PaymentProvider = 'stripe' | 'paypal' | 'binance_pay' | 'pago_movil';

export interface PlanDefinition {
  id: SubscriptionPlanId;
  name: string;
  priceUsd: number;
  badge: string;
  highlight: boolean;
  summary: string;
}

export interface CourseItem {
  id: string;
  title: string;
  subtitle: string;
  category: CourseCategory;
  level: string;
  duration: string;
  lessons: number;
  tag: string;
  modules: string[];
}

export interface LiveClassSession {
  id: string;
  day: string;
  time: string;
  title: string;
  mentor: string;
  focus: string;
  seats: string;
}

export interface MakeYourSelfCatalog {
  totalLibraryCount: number;
  liveWeeklyCount: number;
  plans: PlanDefinition[];
  categories: { id: CourseCategory; label: string; count: number }[];
  liveClasses: LiveClassSession[];
  courses: CourseItem[];
}
