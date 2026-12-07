import React, { useEffect, useState } from 'react';
import { sb } from './api';
import './ask-kari-inbox.css';

const endpoint = 'https://rhbmuxvbmmlbkjegwtgr.supabase.co/functions/v1/kari-ask-inbox';

async function inbox(action, fields = {}) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) throw Error('Sign in to KARI to open Ask Kari.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + session.access_token,
      'Content-Type': 'application/json',
      'X-Kari-Public-Key': import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ action, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Ask Kari is unavailable.');
  return result.data;
}

function webLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}

export default function AskKariInbox() {
  const [conversations, setConversations] = useState(null);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  async function refresh() {
    setError('');
    try { setConversations(await inbox('list')); }
    catch (failure) { setError(failure.message); }
  }
  useEffect(() => { refresh(); }, []);
  return <section className="ask-inbox">
    <div className="card ask-list">
      <div className="ask-bar">
        <label>Conversations <select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">All</option><option value="open">Open</option><option value="closed">Closed</option>
        </select></label>
        <button onClick={refresh}>Refresh inbox</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!conversations && !error && <p role="status">Loading conversations…</p>}
      {conversations?.filter(row => filter === 'all' || row.status === filter).map(row =>
        <button key={row.id} className="ask-thread-button" aria-pressed={selected === row.id}
          onClick={() => setSelected(row.id)}>
          <strong>{row.visitor_name || 'Visitor'}</strong>
          <span>{[row.site_origin, row.status, row.last_sender === 'visitor' && 'Last message from visitor'].filter(Boolean).join(' · ')}</span>
        </button>)}
      {conversations && !conversations.some(row => filter === 'all' || row.status === filter) && <p>No conversations in this view.</p>}
    </div>
    {selected ? <Conversation key={selected} id={selected} onSent={refresh}/> :
      <div className="card"><p>Select a conversation to read and reply.</p></div>}
  </section>;
}

function Conversation({ id, onSent }) {
  const [thread, setThread] = useState(null);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(null);
  const [approval, setApproval] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load(older = false) {
    const page = await inbox('read', { conversationId: id, offset: older ? thread.messages.length : 0 });
    setThread({ ...page, more: page.messages.length === 50, messages: older ? [...thread.messages, ...page.messages] : page.messages });
  }
  async function read(older = false) {
    setBusy(true);
    setError('');
    try { await load(older); } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { read(); }, [id]);

  async function review(event) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    const reply = pending || { messageId: crypto.randomUUID(), body: draft.trim() };
    setPending(reply);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setApproval(await inbox('review', { conversationId: id, ...reply }));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  async function send() {
    if (busy || !pending || !approval) return;
    setBusy(true);
    setError('');
    try {
      await inbox('reply', { conversationId: id, ...pending, approval, confirmed: true });
      setDraft('');
      setPending(null);
      setApproval(null);
      setNotice('Reply sent.');
      onSent();
      await load();
    } catch (failure) {
      setError(failure.message);
      setApproval(null);
    }
    finally { setBusy(false); }
  }

  const conversation = thread?.conversation;
  return <div className="card ask-conversation" aria-label="Selected conversation">
    {error && <p role="alert">{error}</p>}
    <div className="ask-bar">
      <h2>{conversation?.visitor_name || (conversation ? 'Visitor' : 'Conversation')}</h2>
      <button onClick={() => read()} disabled={busy}>Refresh chat</button>
    </div>
    {conversation && <>
      <p className="muted">{[conversation.visitor_email, conversation.site_origin, conversation.status].filter(Boolean).join(' · ')}</p>
      {webLink(conversation.attachment_url) && <p><a href={webLink(conversation.attachment_url)} target="_blank" rel="noreferrer">Open conversation attachment</a></p>}
      {conversation.agent_response && <p className="ask-message">Previous response: {conversation.agent_response}</p>}
      {webLink(conversation.loom_url) && <p><a href={webLink(conversation.loom_url)} target="_blank" rel="noreferrer">Open previous video response</a></p>}
      {thread.more && <button onClick={() => read(true)} disabled={busy}>Load older messages</button>}
      <ol className="ask-messages">
        {[...new Map(thread.messages.map(message => [message.id, message])).values()].reverse().map(message => {
          const image = /^data:image\/(png|jpeg);base64,/.test(message.integration_attachment || '') ? message.integration_attachment : null;
          const attachment = webLink(message.body);
          return <li key={message.id} className="ask-message" data-agent={message.sender === 'agent'}>
            <div className="ask-bar"><strong>{message.sender === 'agent' ? 'Kari' : conversation.visitor_name || 'Visitor'}</strong>
              <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time></div>
            {attachment ? <a href={attachment} target="_blank" rel="noreferrer">{message.body}</a> : <p>{message.body}</p>}
            {image && <img src={image} alt="Screenshot attached to the message" loading="lazy"/>}
          </li>;
        })}
      </ol>
      {approval ? <section aria-label="Review reply" className="ask-message">
        <strong>Send this reply to {conversation.visitor_name || 'this visitor'}?</strong>
        <p>{pending.body}</p>
        <button className="primary" onClick={send} disabled={busy}>Approve and send reply</button>
        <button onClick={() => { setApproval(null); setPending(null); }} disabled={busy}>Back to draft</button>
      </section> : <form onSubmit={review}>
        <label>Reply<textarea rows={4} maxLength={5000} value={draft} disabled={busy || !!pending}
          onChange={event => setDraft(event.target.value)}/></label>
        <button className="primary" disabled={busy || !draft.trim()}>{pending ? 'Review same reply again' : 'Review reply'}</button>
      </form>}
    </>}
    {busy && !thread && <p role="status">Loading messages…</p>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
