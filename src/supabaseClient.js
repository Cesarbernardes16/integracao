import { createClient } from '@supabase/supabase-js'

// Lê a URL e a Chave Pública (Anon) do arquivo .env
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Se as chaves não existirem no .env, o erro abaixo será mostrado.
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("As variáveis VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY não foram encontradas. Verifique seu arquivo .env na raiz do projeto.");
}

// Cria o cliente Supabase usando as chaves corretas
export const supabase = createClient(supabaseUrl, supabaseAnonKey)