/**
 * Supabase client for database operations
 */

import { getSupabaseClient } from '../config/index.js';

const supabase = getSupabaseClient();

export default supabase;