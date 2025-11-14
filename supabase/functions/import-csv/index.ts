import { createClient } from "@supabase/supabase-js";
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  // Trata a requisição pre-flight do CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { trainings } = await req.json();

    if (!trainings || !Array.isArray(trainings)) {
      throw new Error("Dados de treinamento inválidos ou ausentes.");
    }
    
    // --- CORREÇÃO APLICADA AQUI ---
    // Use os NOMES das variáveis de ambiente, não os valores
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // Inicializa o cliente de administração do Supabase
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
      },
    });

    // 1. Apaga todos os registros existentes na tabela
    const { error: deleteError } = await supabaseAdmin
      .from('trainings')
      .delete()
      .neq('id', 0); // Remove todos onde o ID não é 0 (basicamente todos)

    if (deleteError) throw deleteError;

    // 2. Insere os novos registros recebidos do CSV
    // Certifique-se de que a `TrainingsTab.jsx` está enviando o campo `duracao`
    const { error: insertError } = await supabaseAdmin
      .from('trainings')
      .insert(trainings);

    if (insertError) throw insertError;

    // Retorna uma mensagem de sucesso
    return new Response(JSON.stringify({ message: 'Base de dados atualizada com sucesso!' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    // Retorna uma mensagem de erro
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});