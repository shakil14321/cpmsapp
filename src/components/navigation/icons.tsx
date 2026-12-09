/**
 * The app's single icon family (Lucide).
 *
 * Importing glyphs through this module keeps the navigation model free of
 * component references (so it stays unit-testable) and guarantees one visual
 * language across the tab bar and the More menu.
 */
import {
  BarChart3,
  Building2,
  ClipboardList,
  Hammer,
  Home,
  KeyRound,
  ListChecks,
  LogOut,
  Menu,
  ShieldCheck,
  Target,
  User,
  Lock,
  type LucideIcon,
} from 'lucide-react-native';

export type NavIconName =
  | 'home'
  | 'orders'
  | 'work'
  | 'targets'
  | 'more'
  | 'tasks'
  | 'employees'
  | 'reports'
  | 'roles'
  | 'permissions'
  | 'departments'
  | 'profile'
  | 'password'
  | 'signout';

const GLYPHS: Record<NavIconName, LucideIcon> = {
  home: Home,
  orders: ClipboardList,
  work: Hammer,
  targets: Target,
  more: Menu,
  tasks: ListChecks,
  employees: User,
  reports: BarChart3,
  roles: ShieldCheck,
  permissions: KeyRound,
  departments: Building2,
  profile: User,
  password: Lock,
  signout: LogOut,
};

export function NavIcon({
  name,
  color,
  size = 22,
  strokeWidth = 2,
}: {
  name: NavIconName;
  color: string;
  size?: number;
  strokeWidth?: number;
}) {
  const Glyph = GLYPHS[name];
  return <Glyph color={color} size={size} strokeWidth={strokeWidth} />;
}
