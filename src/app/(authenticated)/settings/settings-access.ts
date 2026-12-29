import { PERMISSIONS } from "../../../constants/enums/permissions";

type HasPermission = (permission: string) => boolean;

export const SETTINGS_DESTINATIONS = [
  {
    href: "/templates",
    permissions: [PERMISSIONS.SETTINGS],
  },
  {
    href: "/form-templates",
    permissions: [PERMISSIONS.SETTINGS],
  },
  {
    href: "/settings/ticket-reasons",
    permissions: [PERMISSIONS.OCCURRENCES, PERMISSIONS.TICKETS_MANAGE_REASONS],
  },
  {
    href: "/users",
    permissions: [PERMISSIONS.USERS],
  },
  {
    href: "/access-profiles",
    permissions: [PERMISSIONS.ACCESS_PROFILES],
  },
  {
    href: "/settings/professional-functions",
    permissions: [PERMISSIONS.USERS],
  },
  {
    href: "/settings/audit-logs",
    permissions: [PERMISSIONS.AUDIT_LOGS],
  },
] as const;

export type SettingsDestination =
  (typeof SETTINGS_DESTINATIONS)[number]["href"];

export function canAccessSettings(hasPermission: HasPermission): boolean {
  return hasPermission(PERMISSIONS.SETTINGS);
}

export function getVisibleSettingsDestinations(
  hasPermission: HasPermission,
): SettingsDestination[] {
  if (!canAccessSettings(hasPermission)) return [];

  return SETTINGS_DESTINATIONS.filter(({ permissions }) =>
    permissions.every(hasPermission),
  ).map(({ href }) => href);
}
