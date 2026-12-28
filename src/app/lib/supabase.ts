import { createClient } from '@supabase/supabase-js';
import { isDemoWorkspace } from '../features/demo/mode';

const SUPABASE_URL = 'https://btwakgxtgvaxcfuxefrf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0d2FrZ3h0Z3ZheGNmdXhlZnJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNzA1NzUsImV4cCI6MjEwNDg0NjU3NX0.yFueZsBxfqh62Re6pZJrTRdvqr-Tds95vctycbr9Qig';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, isDemoWorkspace
  ? { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } }
  : undefined);
export { SUPABASE_URL, SUPABASE_ANON_KEY };
