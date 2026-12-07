import { createClient } from 'npm:@supabase/supabase-js@2.102.1';

const central = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const appOrigin = 'https://flowsuite-kari-preview.vercel.app';
const owner = '7ee067cc-b907-450b-82a2-a6ee64f10a1f';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const headers = {
  'Access-Control-Allow-Origin': appOrigin,
  'Access-Control-Allow-Headers': 'authorization, content-type, x-kari-public-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { headers, status });
const encoder = new TextEncoder();
const approvalKey = crypto.subtle.importKey(
  'raw', encoder.encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!),
  { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
);
function approvalData(userId: string, conversationId: string, messageId: string, body: string, expires: number) {
  return encoder.encode(JSON.stringify(['kari-ask-inbox/reply', userId, conversationId, messageId, body, expires]));
}

Deno.serve(async (request) => {
  if (request.headers.get('origin') !== appOrigin) return reply({ error: 'KARI access required.' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);

  const authorization = request.headers.get('authorization');
  const apikey = request.headers.get('x-kari-public-key');
  if (!authorization?.startsWith('Bearer ') || !apikey) return reply({ error: 'Sign in to KARI.' }, 401);
  try {
    const identity = await fetch('https://iavbdjouaqgpsyorkjdv.supabase.co/auth/v1/user', {
      headers: { authorization, apikey },
    });
    if (!identity.ok) return reply({ error: 'Your KARI session could not be verified.' }, 401);
    const user = await identity.json();
    if (user.id !== owner) return reply({ error: 'KARI owner access required.' }, 403);

    const raw = await request.text();
    if (raw.length > 20000) return reply({ error: 'Request is too large.' }, 413);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: 'Invalid request.' }, 400); }
    if (input?.action === 'list') {
      const { data, error } = await central.from('conversations')
        .select('id,visitor_name,site_origin,status,type,updated_at,last_sender')
        .order('updated_at', { ascending: false }).order('id').limit(250);
      if (error) throw error;
      return reply({ data });
    }
    if (!uuid.test(input?.conversationId || '')) return reply({ error: 'Select a conversation.' }, 400);
    const { data: conversation, error } = await central.from('conversations')
      .select('id,visitor_name,visitor_email,site_origin,status,type,attachment_url,loom_url,agent_response,updated_at')
      .eq('id', input.conversationId).maybeSingle();
    if (error) throw error;
    if (!conversation) return reply({ error: 'Conversation unavailable.' }, 404);

    if (input.action === 'read') {
      const offset = Number.isSafeInteger(input.offset) && input.offset >= 0 ? input.offset : 0;
      const { data, error } = await central.from('messages')
        .select('id,sender,body,created_at,integration_attachment')
        .eq('conversation_id', conversation.id).order('created_at', { ascending: false })
        .order('id', { ascending: false }).range(offset, offset + 49);
      if (error) throw error;
      return reply({ data: { conversation, messages: data } });
    }

    if (input.action !== 'review' && input.action !== 'reply') return reply({ error: 'Unknown action.' }, 400);
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (!body || body.length > 5000 || !uuid.test(input.messageId || '')) {
      return reply({ error: 'Enter a reply of up to 5,000 characters.' }, 400);
    }
    if (input.action === 'review') {
      const expires = Date.now() + 10 * 60 * 1000;
      const bytes = await crypto.subtle.sign('HMAC', await approvalKey,
        approvalData(user.id, conversation.id, input.messageId, body, expires));
      return reply({ data: { expires, signature: btoa(String.fromCharCode(...new Uint8Array(bytes))) } });
    }
    const { expires, signature } = input.approval || {};
    if (input.confirmed !== true || !Number.isSafeInteger(expires) || expires <= Date.now() ||
      typeof signature !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(signature)) {
      return reply({ error: 'Review and approve this exact reply before sending.' }, 403);
    }
    const approved = await crypto.subtle.verify('HMAC', await approvalKey,
      Uint8Array.from(atob(signature), char => char.charCodeAt(0)),
      approvalData(user.id, conversation.id, input.messageId, body, expires));
    if (!approved) return reply({ error: 'Review and approve this exact reply before sending.' }, 403);
    const { error: writeError } = await central.from('messages').upsert({
      id: input.messageId,
      conversation_id: conversation.id,
      sender: 'agent',
      sender_name: user.email,
      body,
    }, { onConflict: 'id', ignoreDuplicates: true });
    if (writeError) throw writeError;
    const { data: saved, error: readError } = await central.from('messages')
      .select('id,conversation_id,sender,body,created_at').eq('id', input.messageId).single();
    if (readError) throw readError;
    if (saved.conversation_id !== conversation.id || saved.sender !== 'agent' || saved.body !== body) {
      return reply({ error: 'Reply identifier already used.' }, 409);
    }
    const { error: updateError } = await central.from('conversations')
      .update({ updated_at: saved.created_at, last_sender: 'agent' })
      .eq('id', conversation.id).lte('updated_at', saved.created_at);
    if (updateError) throw updateError;
    return reply({ data: { id: saved.id } });
  } catch {
    return reply({ error: 'Ask Kari could not confirm the request. Try again.' }, 502);
  }
});
