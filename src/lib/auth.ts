import { ingforge } from './ingforge';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

const SESSION_DURATION_DAYS = 7;

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'user' | 'viewer';
  tenant_id: string;
  is_active: boolean;
}

export interface Session {
  id: string;
  user_id: string;
  expires_at: string;
}

export interface AuthResult {
  success: boolean;
  user?: User;
  session?: Session;
  error?: string;
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const useSalt = salt || randomBytes(16).toString('hex');
  const hash = createHash('sha256').update(password + useSalt).digest('hex');
  return { hash: `${useSalt}:${hash}`, salt: useSalt };
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hash] = storedHash.split(':');
  if (!salt || !hash) return false;
  const { hash: computed } = hashPassword(password, salt);
  try {
    return timingSafeEqual(Buffer.from(hash), Buffer.from(computed.split(':')[1]));
  } catch {
    return false;
  }
}

function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

export async function hashToken(token: string): Promise<string> {
  return createHash('sha256').update(token).digest('hex');
}

export async function registerUser(
  email: string,
  password: string,
  name: string,
  tenantId: string,
  role: 'admin' | 'user' | 'viewer' = 'user'
): Promise<AuthResult> {
  try {
    const { data: existing } = await ingforge.database
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .single();

    if (existing) {
      return { success: false, error: 'El email ya está registrado' };
    }

    const { hash } = hashPassword(password);

    const { data: user, error } = await ingforge.database
      .from('users')
      .insert({
        email: email.toLowerCase(),
        password_hash: hash,
        name,
        role,
        tenant_id: tenantId,
        is_active: true
      })
      .select()
      .single();

    if (error || !user) {
      return { success: false, error: error?.message || 'Error creando usuario' };
    }

    return {
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenant_id: user.tenant_id,
        is_active: user.is_active
      }
    };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function loginUser(
  email: string,
  password: string
): Promise<AuthResult> {
  try {
    const { data: user, error } = await ingforge.database
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase())
      .eq('is_active', true)
      .single();

    if (error || !user) {
      return { success: false, error: 'Credenciales inválidas' };
    }

    if (!user.password_hash || !verifyPassword(password, user.password_hash)) {
      return { success: false, error: 'Credenciales inválidas' };
    }

    const token = generateToken();
    const tokenHash = await hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);

    const { data: session, error: sessionError } = await ingforge.database
      .from('sessions')
      .insert({
        user_id: user.id,
        token_hash: tokenHash,
        expires_at: expiresAt.toISOString()
      })
      .select()
      .single();

    if (sessionError || !session) {
      return { success: false, error: 'Error creando sesión' };
    }

    await ingforge.database
      .from('users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', user.id);

    return {
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenant_id: user.tenant_id,
        is_active: user.is_active
      },
      session: {
        id: session.id,
        user_id: session.user_id,
        expires_at: session.expires_at
      }
    };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function validateSession(token: string): Promise<User | null> {
  try {
    const tokenHash = await hashToken(token);

    const { data: session } = await ingforge.database
      .from('sessions')
      .select('*, users(*)')
      .eq('token_hash', tokenHash)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (!session || !session.users) {
      return null;
    }

    const user = session.users;
    if (!user.is_active) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenant_id: user.tenant_id,
      is_active: user.is_active
    };
  } catch {
    return null;
  }
}

export async function logoutUser(token: string): Promise<boolean> {
  try {
    const tokenHash = await hashToken(token);

    await ingforge.database
      .from('sessions')
      .delete()
      .eq('token_hash', tokenHash);

    return true;
  } catch {
    return false;
  }
}

export async function cleanupExpiredSessions(): Promise<number> {
  try {
    await ingforge.database
      .from('sessions')
      .delete()
      .lt('expires_at', new Date().toISOString());

    return 1;
  } catch {
    return 0;
  }
}

export async function getUserById(userId: string): Promise<User | null> {
  try {
    const { data: user } = await ingforge.database
      .from('users')
      .select('*')
      .eq('id', userId)
      .eq('is_active', true)
      .single();

    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenant_id: user.tenant_id,
      is_active: user.is_active
    };
  } catch {
    return null;
  }
}

export function isAdmin(user: User): boolean {
  return user.role === 'admin';
}

export function canAccessTenant(user: User, tenantId: string): boolean {
  return user.tenant_id === tenantId;
}
