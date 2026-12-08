import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { CAR_SUMMARY_LIST, TYPING_TEST_DURATIONS } from '../shared/raceConfig.js';

export const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export class AuthStore {
  constructor(dataDir = path.join(process.cwd(), 'server', 'data')) {
    this.dataDir = dataDir;
    this.usersFile = path.join(this.dataDir, 'users.json');
    this.secretFile = path.join(this.dataDir, '.session_secret');
    this.users = new Map();
    this.emailIndex = new Map();

    const sbUrl = process.env.SUPABASE_URL;
    const sbPublishable = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
    const sbSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

    const hasAnySupabaseConfig = Boolean(sbUrl || sbPublishable || sbSecret);
    this.useSupabase = Boolean(sbUrl && sbPublishable && sbSecret);
    if (hasAnySupabaseConfig && !this.useSupabase) {
      throw new Error(
        'Supabase configuration is incomplete. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.'
      );
    }
    if (this.useSupabase) {
      let parsedUrl;
      try {
        parsedUrl = new URL(sbUrl);
      } catch {
        throw new Error('SUPABASE_URL must be a valid URL.');
      }
      if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost' && parsedUrl.hostname !== '127.0.0.1') {
        throw new Error('SUPABASE_URL must use HTTPS outside local development.');
      }
      this.supabaseUrl = sbUrl.replace(/\/$/, '');
      this.supabasePublishableKey = sbPublishable;
      const authOptions = {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      };
      this.supabase = createClient(this.supabaseUrl, sbPublishable, { auth: authOptions });
      this.supabaseAdmin = createClient(this.supabaseUrl, sbSecret, {
        auth: authOptions,
      });
      this.tokenSecret = null;
    } else {
      if (process.env.NODE_ENV === 'production' && process.env.ALLOW_LOCAL_AUTH !== 'true') {
        throw new Error(
          'Supabase must be configured in production. Set ALLOW_LOCAL_AUTH=true only for an intentional local-auth deployment.'
        );
      }
      console.warn('[AuthStore] Supabase is not configured; using local JSON authentication.');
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

  _createAuthClient() {
    return createClient(this.supabaseUrl, this.supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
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

  async _getRecentTypingTests(userId) {
    const { data, error } = await this.supabaseAdmin
      .from('typing_test_results')
      .select('id, duration_sec, average_wpm, peak_wpm, accuracy, words_typed, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) {
      console.warn('[AuthStore] Typing test history warning:', error.message);
      return [];
    }
    return (data || []).map((r) => ({
      id: r.id,
      durationSec: r.duration_sec,
      avgWpm: Number(r.average_wpm),
      peakWpm: Number(r.peak_wpm),
      accuracy: Number(r.accuracy),
      wordsTyped: r.words_typed,
      completedAt: r.created_at,
    }));
  }

  async _getProfile(userId) {
    const full = await this.supabaseAdmin
      .from('profiles')
      .select('id, display_name, races, wins, best_wpm, typing_tests, best_accuracy')
      .eq('id', userId)
      .maybeSingle();
    if (!full.error || !/(typing_tests|best_accuracy)/i.test(full.error.message || '')) {
      if (full.error) console.warn('[AuthStore] Profile read warning:', full.error.message);
      return full.data || null;
    }

    // The hosted project may be serving the prior race-only schema while the
    // additive typing-test migration is awaiting review/application.
    const legacy = await this.supabaseAdmin
      .from('profiles')
      .select('id, display_name, races, wins, best_wpm')
      .eq('id', userId)
      .maybeSingle();
    if (legacy.error) {
      console.warn('[AuthStore] Legacy profile read warning:', legacy.error.message);
      return null;
    }
    return legacy.data ? { ...legacy.data, typing_tests: 0, best_accuracy: 0 } : null;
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
      const profile = await this._getProfile(u.id);
      const recentTypingTests = await this._getRecentTypingTests(u.id);
      return {
        id: u.id,
        name: profile?.display_name || u.user_metadata?.display_name || 'Racer',
        email: u.email,
        stats: {
          races: profile?.races || 0,
          wins: profile?.wins || 0,
          bestWpm: profile?.best_wpm || 0,
          typingTests: profile?.typing_tests || 0,
          bestAccuracy: Number(profile?.best_accuracy || 0),
        },
        recentTypingTests,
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
    const results = Array.isArray(user.typingTestResults) ? user.typingTestResults : [];
    const stats = user.stats || {};
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      stats: {
        races: stats.races || 0,
        wins: stats.wins || 0,
        bestWpm: stats.bestWpm || 0,
        typingTests: stats.typingTests ?? results.length,
        bestAccuracy: stats.bestAccuracy ?? Math.max(0, ...results.map((r) => Number(r.accuracy) || 0)),
      },
      recentTypingTests: results.slice(0, 5),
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
      const { data, error } = await this._createAuthClient().auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: { data: { display_name: cleanName } },
      });
      if (error) return { error: error.message };
      const uid = data.user?.id;

      if (!data.session?.access_token) {
        return {
          requiresConfirmation: true,
          message: 'Account created! Please check your email to confirm your address, then sign in.',
        };
      }

      return {
        user: {
          id: uid,
          name: cleanName,
          email: cleanEmail,
          stats: { races: 0, wins: 0, bestWpm: 0, typingTests: 0, bestAccuracy: 0 },
          recentTypingTests: [],
        },
        token: data.session.access_token,
        refreshToken: data.session.refresh_token,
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
      stats: { races: 0, wins: 0, bestWpm: 0, typingTests: 0, bestAccuracy: 0 },
      typingTestResults: [],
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
      const { data, error } = await this._createAuthClient().auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });
      if (error || !data?.user || !data.session?.access_token) {
        return { error: error?.message || 'Invalid email or password.' };
      }
      const u = data.user;
      const profile = await this._getProfile(u.id);
      const recentTypingTests = await this._getRecentTypingTests(u.id);
      return {
        user: {
          id: u.id,
          name: profile?.display_name || u.user_metadata?.display_name || 'Racer',
          email: u.email,
          stats: {
            races: profile?.races || 0,
            wins: profile?.wins || 0,
            bestWpm: profile?.best_wpm || 0,
            typingTests: profile?.typing_tests || 0,
            bestAccuracy: Number(profile?.best_accuracy || 0),
          },
          recentTypingTests,
        },
        token: data.session.access_token,
        refreshToken: data.session.refresh_token,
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

  async listRecentRaces(userId, limit = 8) {
    if (!this.useSupabase || !userId) return [];
    const { data, error } = await this.supabaseAdmin
      .from('race_results')
      .select('id, mode, rank, wpm, accuracy, finish_time_sec, map_id, car_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(Math.max(1, Math.min(Number(limit) || 8, 20)));
    if (error) {
      console.error('[AuthStore] Failed loading recent races:', error.message);
      throw error;
    }
    return (data || []).map((race) => ({
      id: race.id,
      mode: race.mode,
      rank: race.rank,
      wpm: race.wpm,
      accuracy: Number(race.accuracy),
      finishTimeSec: race.finish_time_sec === null ? null : Number(race.finish_time_sec),
      mapId: race.map_id,
      carId: race.car_id,
      carName: CAR_SUMMARY_LIST.find((car) => car.id === race.car_id)?.name || race.car_id,
      createdAt: race.created_at,
    }));
  }

  async refreshSession(refreshToken) {
    if (!this.useSupabase || typeof refreshToken !== 'string' || !refreshToken) {
      return { error: 'Session refresh is unavailable.' };
    }
    const { data, error } = await this._createAuthClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data?.session?.access_token || !data?.user) {
      return { error: 'Session expired. Please sign in again.' };
    }
    const profile = await this._getProfile(data.user.id);
    return {
      token: data.session.access_token,
      refreshToken: data.session.refresh_token,
      user: {
        id: data.user.id,
        name: profile?.display_name || data.user.user_metadata?.display_name || 'Racer',
        email: data.user.email,
        stats: {
          races: profile?.races || 0,
          wins: profile?.wins || 0,
          bestWpm: profile?.best_wpm || 0,
          typingTests: profile?.typing_tests || 0,
          bestAccuracy: Number(profile?.best_accuracy || 0),
        },
        recentTypingTests: await this._getRecentTypingTests(data.user.id),
      },
    };
  }

  async signOut(accessToken, refreshToken) {
    if (!this.useSupabase) return { revoked: false };
    if (!accessToken || !refreshToken) return { revoked: false };

    // Create an isolated Auth client per request so concurrent users never
    // share mutable session state in this long-running Express process.
    const authClient = this._createAuthClient();
    const { error: sessionError } = await authClient.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessionError) {
      console.warn('[AuthStore] Could not restore session for sign out:', sessionError.message);
      return { revoked: false };
    }
    const { error } = await authClient.auth.signOut({ scope: 'local' });
    if (error) {
      console.warn('[AuthStore] Supabase sign out warning:', error.message);
      return { revoked: false };
    }
    return { revoked: true };
  }

  async recordRaceResult(userId, result) {
    if (!userId || !result) return null;
    if (this.useSupabase) {
      const { data, error } = await this.supabaseAdmin.rpc('record_race_result', {
        p_user_id: userId,
        p_race_id: result.raceId,
        p_rank: result.rank,
        p_wpm: result.wpm,
        p_accuracy: result.accuracy,
        p_finish_time_sec: result.finishTimeSec,
        p_map_id: result.mapId,
        p_car_id: result.carId,
      });
      if (error) {
        console.error('[AuthStore] Failed recording race result:', error.message);
        return null;
      }
      const updated = Array.isArray(data) ? data[0] : data;
      if (!updated) return null;
      const profile = await this._getProfile(userId);
      return {
        races: updated.races,
        wins: updated.wins,
        bestWpm: updated.best_wpm,
        typingTests: profile?.typing_tests || 0,
        bestAccuracy: Number(profile?.best_accuracy || 0),
      };
    }

    const user = this.users.get(userId);
    if (!user) return null;
    user.stats = { races: 0, wins: 0, bestWpm: 0, typingTests: 0, bestAccuracy: 0, ...user.stats };
    if (result.raceId) {
      if (!Array.isArray(user.recentRaceIds)) user.recentRaceIds = [];
      if (user.recentRaceIds.includes(result.raceId)) {
        return { ...user.stats };
      }
      user.recentRaceIds.push(result.raceId);
      if (user.recentRaceIds.length > 50) {
        user.recentRaceIds = user.recentRaceIds.slice(-50);
      }
    }
    user.stats.races += 1;
    if (result.rank === 1 || result.won === true) user.stats.wins += 1;
    if (typeof result.wpm === 'number' && result.wpm > user.stats.bestWpm) {
      user.stats.bestWpm = Math.round(result.wpm);
    }
    if (Number.isFinite(Number(result.accuracy))) {
      user.stats.bestAccuracy = Math.max(user.stats.bestAccuracy, Number(result.accuracy));
    }
    this._saveLocal();
    return { ...user.stats };
  }

  async recordTypingTestResult(userId, result) {
    if (!userId || !result) return null;
    const durationSec = Number(result.durationSec);
    const avgWpm = Number(result.avgWpm);
    const peakWpm = Number(result.peakWpm);
    const accuracy = Number(result.accuracy);
    const wordsTyped = Number(result.wordsTyped);
    if (!TYPING_TEST_DURATIONS.includes(durationSec)
      || !Number.isFinite(avgWpm) || avgWpm < 0 || avgWpm > 500
      || !Number.isFinite(peakWpm) || peakWpm < 0 || peakWpm > 500
      || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100
      || !Number.isInteger(wordsTyped) || wordsTyped < 0 || wordsTyped > 10000) return null;

    const record = {
      durationSec,
      avgWpm: Number(avgWpm.toFixed(1)),
      peakWpm: Number(peakWpm.toFixed(1)),
      accuracy: Number(accuracy.toFixed(1)),
      wordsTyped,
      completedAt: new Date().toISOString(),
    };

    if (this.useSupabase) {
      const { data, error } = await this.supabaseAdmin.rpc('record_typing_test_result', {
        p_user_id: userId,
        p_duration_sec: durationSec,
        p_average_wpm: record.avgWpm,
        p_peak_wpm: record.peakWpm,
        p_accuracy: record.accuracy,
        p_words_typed: wordsTyped,
      });
      if (error) {
        console.error('[AuthStore] Failed saving typing-test result:', error.message);
        return null;
      }
      const updated = Array.isArray(data) ? data[0] : data;
      if (!updated) return null;
      return {
        stats: {
          races: updated.races,
          wins: updated.wins,
          bestWpm: updated.best_wpm,
          typingTests: updated.typing_tests,
          bestAccuracy: Number(updated.best_accuracy || 0),
        },
        recentTypingTests: await this._getRecentTypingTests(userId),
      };
    }

    const user = this.users.get(userId);
    if (!user) return null;
    user.stats = { races: 0, wins: 0, bestWpm: 0, typingTests: 0, bestAccuracy: 0, ...user.stats };
    user.stats.typingTests++;
    user.stats.bestWpm = Math.max(user.stats.bestWpm, Math.round(record.peakWpm));
    user.stats.bestAccuracy = Math.max(user.stats.bestAccuracy, record.accuracy);
    user.typingTestResults = [record, ...(Array.isArray(user.typingTestResults) ? user.typingTestResults : [])].slice(0, 20);
    this._saveLocal();

    const sanitized = this.sanitizeUser(user);
    return { stats: sanitized.stats, recentTypingTests: sanitized.recentTypingTests };
  }
}
