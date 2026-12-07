/** Platform rolleri. Yetki yalnızca role değil, kaynak sahipliğine de bakılarak verilir. */
export const ROLES = ['super_admin', 'admin', 'support', 'teacher', 'parent', 'student'] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: readonly Role[] = ['super_admin', 'admin', 'support'];
/** Kendi kendine kayıt olabilen roller. Öğrenciler (18 yaş altı) veli tarafından oluşturulur. */
export const SELF_REGISTER_ROLES = ['parent', 'teacher'] as const;
export type SelfRegisterRole = (typeof SELF_REGISTER_ROLES)[number];

/** MFA zorunlu olan roller. */
export const MFA_REQUIRED_ROLES: readonly Role[] = ['super_admin', 'admin', 'support'];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Süper yönetici',
  admin: 'Yönetici',
  support: 'Destek ekibi',
  teacher: 'Öğretmen',
  parent: 'Veli',
  student: 'Öğrenci',
};

/** Kullanıcının girişten sonra yönlendirileceği ana panel. */
export function homePathForRoles(roles: readonly Role[]): string {
  if (roles.some((r) => STAFF_ROLES.includes(r))) return '/yonetim';
  if (roles.includes('teacher')) return '/panel/ogretmen';
  if (roles.includes('parent')) return '/panel/veli';
  if (roles.includes('student')) return '/panel/ogrenci';
  return '/';
}

export function isStaff(roles: readonly Role[]): boolean {
  return roles.some((r) => STAFF_ROLES.includes(r));
}
