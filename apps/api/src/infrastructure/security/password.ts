import * as argon2 from 'argon2';

/**
 * Argon2id (OWASP önerisi: m=19 MiB, t=2, p=1). Parametreler hash içinde saklandığından
 * ileride yükseltildiğinde `needsRehash` ile girişte yeniden hash'lenir.
 */
const OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, OPTIONS);
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function needsRehash(hash: string): boolean {
  return argon2.needsRehash(hash, OPTIONS);
}

/** Kullanıcı bulunamadığında da aynı süreyi harcamak için (kullanıcı adı keşfini zorlaştırır). */
let dummyHash: Promise<string> | undefined;
export async function burnPasswordCheck(plain: string): Promise<void> {
  dummyHash ??= hashPassword('odak-dummy-password-0000');
  await verifyPassword(await dummyHash, plain);
}
