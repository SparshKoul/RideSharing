/**
 * Server-Sent Events hub: one or more open streams per signed-in user.
 * shortcut: in-memory, so it only works with a single backend process; use Redis pub/sub when scaling out.
 */

import supabase from '../utils/db.js';
import { matchesCategory } from './rideRules.js';

const HEARTBEAT_MS = 25 * 1000;
const OFFLINE_GRACE_MS = 60 * 1000;
const DRIVER_CACHE_MS = 5 * 1000;

const streams = new Map(); // userId -> Set<{ res, role }>
const offlineTimers = new Map(); // driverId -> timeout

const write = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

export const isConnected = (userId) => streams.has(userId);

export const sendToUser = (userId, event, data) => {
  for (const { res } of streams.get(userId) || []) write(res, event, data);
};

let onlineCache = { at: 0, rows: [] };

export const invalidateDrivers = () => {
  onlineCache = { at: 0, rows: [] };
};

const onlineDrivers = async () => {
  if (Date.now() - onlineCache.at < DRIVER_CACHE_MS) return onlineCache.rows;
  const { data, error } = await supabase.from('drivers').select('id, is_online, vehicle_jsonb').eq('is_online', true);
  if (error) return onlineCache.rows;
  onlineCache = { at: Date.now(), rows: data || [] };
  return onlineCache.rows;
};

/** Send to every connected, online driver whose vehicle category is `slug`. */
export const sendToMatchingDrivers = async (slug, event, data, exceptId = null) => {
  for (const driver of await onlineDrivers()) {
    if (driver.id !== exceptId && matchesCategory(driver, slug)) sendToUser(driver.id, event, data);
  }
};

const markOfflineLater = (driverId) => {
  clearTimeout(offlineTimers.get(driverId));
  offlineTimers.set(
    driverId,
    setTimeout(async () => {
      offlineTimers.delete(driverId);
      if (isConnected(driverId)) return;
      await supabase.from('drivers').update({ is_online: false, updated_at: new Date().toISOString() }).eq('id', driverId);
      invalidateDrivers();
    }, OFFLINE_GRACE_MS)
  );
};

/** Attach an open SSE response to `user`; cleans up (and schedules driver offline) on disconnect. */
export const register = (res, user) => {
  const entry = { res, role: user.role };
  if (!streams.has(user.id)) streams.set(user.id, new Set());
  streams.get(user.id).add(entry);
  clearTimeout(offlineTimers.get(user.id));
  offlineTimers.delete(user.id);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  res.on('close', () => {
    clearInterval(heartbeat);
    const set = streams.get(user.id);
    set?.delete(entry);
    if (set && set.size === 0) {
      streams.delete(user.id);
      if (user.role === 'driver') markOfflineLater(user.id);
    }
  });
};
