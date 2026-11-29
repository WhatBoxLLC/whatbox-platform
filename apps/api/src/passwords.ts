// Optional member passwords, hashed with argon2id (OWASP's recommended settings: 19 MiB, 2 passes).
import { hash, verify } from '@node-rs/argon2';
import { Pbkdf2Hasher, type PasswordHasher } from '@whatbox/core';

const ARGON2ID = 2; // Algorithm.Argon2id (a const enum, so not importable at runtime under tsx)

export class Argon2Hasher implements PasswordHasher {
  private pbkdf2 = new Pbkdf2Hasher();
  async hash(password: string) {
    return hash(password.normalize('NFKC'), { algorithm: ARGON2ID, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  }
  async verify(stored: string, password: string) {
    if (stored.startsWith('pbkdf2$')) return this.pbkdf2.verify(stored, password);
    try { return await verify(stored, password.normalize('NFKC')); } catch { return false; }
  }
}
