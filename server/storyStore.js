import crypto from 'crypto';
import { storySegment } from '../shared/meridianStory.js';
import { isStoryId, validStoryCheckpoint } from '../shared/storyCatalog.js';

export const RANKED_SECONDS = 60;
export const rankedText = () => Array.from({ length: 12 }, (_, i) => storySegment(i).text).join(' ');

export class StoryStore {
  constructor(authStore) {
    this.auth = authStore;
    this.sessions = new Map();
    this.local = new Map();
  }
  async read(userId, storyId = 'meridian') {
    if (!isStoryId(storyId)) throw new Error('Unknown story');
    if (storyId !== 'meridian') {
      if (!this.auth.useSupabase) return this.auth.users.get(userId)?.storyCollection?.[storyId] || null;
      const { data, error } = await this.auth.supabaseAdmin.from('story_collection_progress').select('checkpoint, revision').eq('user_id', userId).eq('story_id', storyId).maybeSingle();
      if (error) throw error;
      return data ? { checkpoint: data.checkpoint, revision: data.revision } : null;
    }
    if (!this.auth.useSupabase) return this.auth.users.get(userId)?.storyProgress || null;
    const { data, error } = await this.auth.supabaseAdmin.from('story_progress')
      .select('checkpoint, revision').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data ? { checkpoint: data.checkpoint, revision: data.revision } : null;
  }
  async save(userId, checkpoint, revision, storyId = 'meridian') {
    if (!validStoryCheckpoint(storyId, checkpoint) || !Number.isSafeInteger(revision) || revision < 0) return { invalid: true };
    if (storyId !== 'meridian') {
      if (this.auth.useSupabase) {
        const { data, error } = await this.auth.supabaseAdmin.rpc('save_story_collection_checkpoint', {
          p_user_id: userId, p_story_id: storyId, p_checkpoint: checkpoint, p_revision: revision
        });
        if (error) throw error;
        return data ? { checkpoint, revision: data } : { conflict: true };
      }
      const user = this.auth.users.get(userId);
      if (!user) return { invalid: true };
      user.storyCollection ||= {};
      if ((user.storyCollection[storyId]?.revision || 0) !== revision) return { conflict: true };
      user.storyCollection[storyId] = { checkpoint, revision: revision + 1 };
      this.auth._saveLocal();
      return user.storyCollection[storyId];
    }
    if (this.auth.useSupabase) {
      const { data, error } = await this.auth.supabaseAdmin.rpc('save_story_checkpoint', {
        p_user_id: userId, p_checkpoint: checkpoint, p_revision: revision
      });
      if (error) throw error;
      return data ? { checkpoint, revision: data } : { conflict: true };
    }
    const user = this.auth.users.get(userId);
    if (!user) return { invalid: true };
    if ((user.storyProgress?.revision || 0) !== revision) return { conflict: true };
    user.storyProgress = { checkpoint, revision: revision + 1 };
    this.auth._saveLocal();
    return user.storyProgress;
  }
  startRanked(userId) {
    const now = Date.now();
    for (const [id, s] of this.sessions) if (now - s.started > 120000) this.sessions.delete(id);
    for (const [id, s] of this.sessions) if (s.userId === userId) this.sessions.delete(id);
    const id = crypto.randomUUID();
    this.sessions.set(id, { userId, started: now });
    return { id, seconds: RANKED_SECONDS, text: rankedText() };
  }
  async finishRanked(userId, id, typedText) {
    const session = this.sessions.get(id);
    if (!session || session.userId !== userId) return null;
    const elapsed = (Date.now() - session.started) / 1000;
    if (elapsed < RANKED_SECONDS || elapsed > RANKED_SECONDS + 30
      || typeof typedText !== 'string' || !typedText.length
      || typedText.length > RANKED_SECONDS * 28 || !rankedText().startsWith(typedText)) return null;
    this.sessions.delete(id);
    const score = { id, userId, chars: typedText.length, wpm: Number((typedText.length / 5 / (RANKED_SECONDS / 60)).toFixed(1)) };
    if (this.auth.useSupabase) {
      const { error } = await this.auth.supabaseAdmin.from('story_ranked_scores').insert({
        id, user_id: userId, chars: score.chars, wpm: score.wpm
      });
      if (error) throw error;
    } else {
      const user = this.auth.users.get(userId);
      user.storyRankedBest = Math.max(user.storyRankedBest || 0, score.wpm);
      this.auth._saveLocal();
    }
    return score;
  }
  async leaderboard() {
    if (!this.auth.useSupabase) return [...this.auth.users.values()]
      .filter(u => u.storyRankedBest).sort((a,b) => b.storyRankedBest - a.storyRankedBest)
      .slice(0, 20).map(u => ({ name: u.name, wpm: u.storyRankedBest }));
    const { data, error } = await this.auth.supabaseAdmin.from('story_ranked_scores')
      .select('user_id, wpm, profiles!inner(display_name)').order('wpm', { ascending: false }).limit(200);
    if (error) throw error;
    const seen = new Set();
    return (data || []).filter(r => {
      if (seen.has(r.user_id)) return false;
      seen.add(r.user_id); return true;
    }).slice(0, 20).map(r => ({ name: r.profiles.display_name, wpm: Number(r.wpm) }));
  }
}
