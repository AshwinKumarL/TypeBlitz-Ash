/**
 * server/rateLimiter.js
 * Bounded, proxy-aware sliding-window / fixed-window rate limiter for auth endpoints.
 * Separates IP buckets from normalized email/account buckets so users behind a
 * shared NAT or proxy do not accidentally lock each other out.
 */

export function normalizeEmailKey(rawEmail) {
  if (typeof rawEmail !== 'string') return '';
  const trimmed = rawEmail.trim().toLowerCase().slice(0, 160);
  return trimmed.includes('@') ? trimmed : '';
}

export function getClientIp(req) {
  // Express populates req.ip according to `app.set('trust proxy', ...)`
  const ip = req?.ip || req?.socket?.remoteAddress || 'unknown';
  return String(ip).replace(/^::ffff:/, '');
}

export class FixedWindowStore {
  constructor({ maxEntries = 5000 } = {}) {
    this.maxEntries = maxEntries;
    this.buckets = new Map(); // key -> { count, resetAt }
  }

  consume(key, limit, windowMs, now = Date.now()) {
    if (!key || limit <= 0 || windowMs <= 0) {
      return { allowed: true, remaining: limit, retryAfterSec: 0 };
    }

    let entry = this.buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && this.buckets.size >= this.maxEntries) {
        this.prune(now);
        if (this.buckets.size >= this.maxEntries) {
          const oldestKey = this.buckets.keys().next().value;
          if (oldestKey !== undefined) this.buckets.delete(oldestKey);
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, entry);
    }

    entry.count += 1;
    const allowed = entry.count <= limit;
    const retryAfterSec = allowed ? 0 : Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return {
      allowed,
      remaining: Math.max(0, limit - entry.count),
      retryAfterSec,
      resetAt: entry.resetAt,
    };
  }

  prune(now = Date.now()) {
    for (const [key, entry] of this.buckets.entries()) {
      if (entry.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }

  clear() {
    this.buckets.clear();
  }
}

export function createAuthRateLimiter({
  windowMs = 15 * 60 * 1000,
  loginIpMax = 30,
  loginAccountMax = 10,
  registerIpMax = 15,
  registerAccountMax = 8,
  refreshIpMax = 40,
  nowFn = () => Date.now(),
} = {}) {
  const store = new FixedWindowStore({ maxEntries: 5000 });

  const limitsByAction = {
    login: { ipMax: loginIpMax, accountMax: loginAccountMax },
    register: { ipMax: registerIpMax, accountMax: registerAccountMax },
    refresh: { ipMax: refreshIpMax, accountMax: 0 },
  };

  function middleware(action) {
    const cfg = limitsByAction[action] || limitsByAction.login;
    return (req, res, next) => {
      const now = nowFn();
      const ip = getClientIp(req);
      const email = normalizeEmailKey(req.body?.email);

      const ipResult = store.consume(`ip:${action}:${ip}`, cfg.ipMax, windowMs, now);
      if (!ipResult.allowed) {
        res.set('Retry-After', String(ipResult.retryAfterSec));
        return res.status(429).json({
          error: 'Too many authentication attempts from this network. Please try again later.',
        });
      }

      if (email && cfg.accountMax > 0) {
        const acctIpResult = store.consume(
          `acct-ip:${action}:${ip}:${email}`,
          cfg.accountMax,
          windowMs,
          now
        );
        if (!acctIpResult.allowed) {
          res.set('Retry-After', String(acctIpResult.retryAfterSec));
          return res.status(429).json({
            error: 'Too many authentication attempts for this account. Please try again later.',
          });
        }

        const acctGlobalResult = store.consume(
          `acct:${action}:${email}`,
          cfg.accountMax * 2,
          windowMs,
          now
        );
        if (!acctGlobalResult.allowed) {
          res.set('Retry-After', String(acctGlobalResult.retryAfterSec));
          return res.status(429).json({
            error: 'Too many authentication attempts for this account. Please try again later.',
          });
        }
      }

      return next();
    };
  }

  return {
    store,
    middleware,
  };
}
