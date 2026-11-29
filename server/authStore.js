import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

export const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export class AuthStore {
  constructor(dataDir = path.join(process.cwd(), 'server', 'data')) {
    this.dataDir = dataDir;
    this.usersFile = path.join(this.dataDir, 'users.json');
    this.secretFile = path.join(this.dataDir, '.session_secret');
    this.users = new Map();
    this.emailIndex = new Map();

    const sbUrl = process.env.SUPABASE_URL;
    const sbAnon = process.env.SUPABASE_ANON_KEY;
    const sbService = process.env.SUPABASE_SERVICE_ROLE_KEY;

    this.useSupabase = Boolean(sbUrl && sbAnon);
    if (this.useSupabase) {
      if (!sbService) {
        console.warn(
          '[AuthStore] SUPABASE_URL is configured without SUPABASE_SERVICE_ROLE_KEY; profile writes and race stat updates may fail under Supabase RLS.'
        );
      }
      this.supabase = createClient(sbUrl, sbAnon, { auth: { persistSession: false } });
      this.supabaseAdmin = createClient(sbUrl, sbService || sbAnon, {
        auth: { persistSession: false },
      });
      this.tokenSecret = null;
    } else {
      this.tokenSecret = this._resolveLocalSecret();
      this._loadLocal();
    }
  }

  _resolveLocalSecret() {
    if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
      return process.env.SESSION_SECRET.trim();
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SESSION_SECRET environment variable (>= 16 chars) is required in production when using local authentication.'
      );
    }
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (fs.existsSync(this.secretFile)) {
      const existing = fs.readFileSync(this.secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(this.secretFile, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  }

  _loadLocal() {
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      if (fs.existsSync(this.usersFile)) {
        const raw = fs.readFileSync(this.usersFile, 'utf8');
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          for (const u of list) {
            this.users.set(u.id, u);
            this.emailIndex.set(u.email.toLowerCase(), u.id);
          }
        }
      }
    } catch (err) {
      console.warn('[AuthStore] Load warning:', err.message);
    }
  }

  _saveLocal() {
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      const list = Array.from(this.users.values());
      fs.writeFileSync(this.usersFile, JSON.stringify(list, null, 2), 'utf8');
    } catch (err) {
      console.error('[AuthStore] Save error:', err.message);
    }
  }

  _hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString('hex');
  }

  _signToken(userId, issuedAtMs = Date.now()) {
    const payload = Buffer.from(JSON.stringify({ uid: userId, iat: issuedAtMs })).toString('base64url');
    const sig = crypto.createHmac('sha256', this.tokenSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  async verifyToken(token) {
    if (!token || typeof token !== 'string') return null;

    if (this.useSupabase) {
      const { data, error } = await this.supabase.auth.getUser(token);
      if (error || !data?.user) return null;
      const u = data.user;
      const { data: profile, error: profileErr } = await this.supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', u.id)
        .maybeSingle();
      if (profileErr) {
        console.warn('[AuthStore] Profile read warning:', profileErr.message);
      }
      return {
        id: u.id,
        name: profile?.display_name || u.user_metadata?.display_name || 'Racer',
        email: u.email,
        stats: {
          races: profile?.races || 0,
          wins: profile?.wins || 0,
          bestWpm: profile?.best_wpm || 0,
        },
      };
    }

    if (!token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto.createHmac('sha256', this.tokenSecret).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (typeof data.iat !== 'number') return null;
      const ageMs = Date.now() - data.iat;
      if (ageMs < -60000 || ageMs > TOKEN_TTL_MS) return null;
      const user = this.users.get(data.uid);
      return user ? this.sanitizeUser(user) : null;
    } catch {
      return null;
    }
  }

  sanitizeUser(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      stats: user.stats || { races: 0, wins: 0, bestWpm: 0 },
    };
  }

  async register({ name, email, password }) {
    const cleanName = String(name || '').trim().slice(0, 18);
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (cleanName.length < 2) return { error: 'Display name must be at least 2 characters.' };
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) return { error: 'Please enter a valid email address.' };
    if (cleanPassword.length < 6) return { error: 'Password must be at least 6 characters.' };

    if (this.useSupabase) {
      const { data, error } = await this.supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: { data: { display_name: cleanName } },
      });
      if (error) return { error: error.message };
      const uid = data.user?.id;
      if (uid) {
        const { error: upsertErr } = await this.supabaseAdmin.from('profiles').upsert({
          id: uid,
          display_name: cleanName,
          email: cleanEmail,
          races: 0,
          wins: 0,
          best_wpm: 0,
        });
        if (upsertErr) {
          console.error('[AuthStore] Supabase profile upsert failed:', upsertErr.message);
        }
      }

      if (!data.session?.access_token) {
        return {
          requiresConfirmation: true,
          message: 'Account created! Please check your email to confirm your address, then sign in.',
        };
      }

      return {
        user: { id: uid, name: cleanName, email: cleanEmail, stats: { races: 0, wins: 0, bestWpm: 0 } },
        token: data.session.access_token,
      };
    }

    if (this.emailIndex.has(cleanEmail)) {
      return { error: 'An account with this email already exists.' };
    }

    const id = crypto.randomUUID();
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = this._hashPassword(cleanPassword, salt);

    const user = {
      id,
      name: cleanName,
      email: cleanEmail,
      salt,
      passwordHash,
      stats: { races: 0, wins: 0, bestWpm: 0 },
      createdAt: new Date().toISOString(),
    };

    this.users.set(id, user);
    this.emailIndex.set(cleanEmail, id);
    this._saveLocal();

    return {
      user: this.sanitizeUser(user),
      token: this._signToken(id),
    };
  }

  async login({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (this.useSupabase) {
      const { data, error } = await this.supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });
      if (error || !data?.user || !data.session?.access_token) {
        return { error: error?.message || 'Invalid email or password.' };
      }
      const u = data.user;
      const { data: profile, error: profileErr } = await this.supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', u.id)
        .maybeSingle();
      if (profileErr) {
        console.warn('[AuthStore] Profile fetch warning on login:', profileErr.message);
      }
      return {
        user: {
          id: u.id,
          name: profile?.display_name || u.user_metadata?.display_name || 'Racer',
          email: u.email,
          stats: {
            races: profile?.races || 0,
            wins: profile?.wins || 0,
            bestWpm: profile?.best_wpm || 0,
          },
        },
        token: data.session.access_token,
      };
    }

    const userId = this.emailIndex.get(cleanEmail);
    if (!userId) return { error: 'Invalid email or password.' };

    const user = this.users.get(userId);
    const hash = this._hashPassword(cleanPassword, user.salt);
    if (hash !== user.passwordHash) return { error: 'Invalid email or password.' };

    return {
      user: this.sanitizeUser(user),
      token: this._signToken(user.id),
    };
  }

  async recordRaceResult(userId, { won, wpm }) {
    if (!userId) return;
    if (this.useSupabase) {
      const { data: profile, error: fetchErr } = await this.supabaseAdmin
        .from('profiles')
        .select('races, wins, best_wpm')
        .eq('id', userId)
        .maybeSingle();
      if (fetchErr) {
        console.error('[AuthStore] Failed reading profile for stat update:', fetchErr.message);
        return;
      }
      if (!profile) return;
      const { error: updateErr } = await this.supabaseAdmin
        .from('profiles')
        .update({
          races: (profile.races || 0) + 1,
          wins: (profile.wins || 0) + (won ? 1 : 0),
          best_wpm: Math.max(profile.best_wpm || 0, Math.round(wpm || 0)),
        })
        .eq('id', userId);
      if (updateErr) {
        console.error('[AuthStore] Failed updating race stats:', updateErr.message);
      }
      return;
    }

    const user = this.users.get(userId);
    if (!user) return;
    if (!user.stats) user.stats = { races: 0, wins: 0, bestWpm: 0 };
    user.stats.races += 1;
    if (won) user.stats.wins += 1;
    if (typeof wpm === 'number' && wpm > user.stats.bestWpm) {
      user.stats.bestWpm = Math.round(wpm);
    }
    this._saveLocal();
  }
}
