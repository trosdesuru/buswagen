export {
  DemoSessionProvider,
  useDemoSession,
} from "./model/DemoSessionContext";

export {
  DASHBOARD_ROUTES,
  DEFAULT_DEMO_SESSION,
  DEMO_SESSION_STORAGE_KEY,
  ROLE_DEFINITIONS,
  ROLE_SELECT_OPTIONS,
  SHELL_NAV_SECTIONS,
  isOperationalRole,
  parseStoredDemoSession,
} from "./model/roleConfig";
export type {
  DashboardRoute,
  OperationalRole,
  RoleDefinition,
  ShellNavIcon,
  ShellNavItem,
  ShellNavSection,
  ShellNavSectionId,
  StoredDemoSession,
} from "./model/roleConfig";

export { EditProfileModal } from "./ui/EditProfileModal";
export type { EditProfileModalProps } from "./ui/EditProfileModal";
