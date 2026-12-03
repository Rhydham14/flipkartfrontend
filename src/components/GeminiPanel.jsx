import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { GEMINI_KEY_URL } from '../config.js';
import Icon from './icons.jsx';
import { ErrorBox, useAction } from './ui.jsx';

// Very small formatter for Gemini replies: **bold**, `code`, bullet and numbered lists, paragraphs.
function inline(text, key) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <b key={key + '-' + i}>{p.slice(2, -2)}</b>;
    if (/^`[^`]+`$/.test(p)) return <code key={key + '-' + i}>{p.slice(1, -1)}</code>;
    return p;
  });
}
function Md({ text }) {
  const out = [];
  let list = null;
  const flush = () => {
    if (list) {
      out.push(list.ordered ? <ol key={'l' + out.length}>{list.items}</ol> : <ul key={'l' + out.length}>{list.items}</ul>);
      list = null;
    }
  };
  text.split('\n').forEach((line, i) => {
    const b = /^\s*[-*•]\s+(.*)/.exec(line);
    const n = /^\s*\d+[.)]\s+(.*)/.exec(line);
    if (b || n) {
      const ordered = !!n;
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push(<li key={i}>{inline((b || n)[1], i)}</li>);
    } else {
      flush();
      if (line.trim()) out.push(<p key={i}>{inline(line, i)}</p>);
    }
  });
  flush();
  return <div className="md">{out}</div>;
}

const CHIPS = [
  'What can you do?',
  'Which of my products need attention?',
  'How can I get more orders?',
  'Write a better title for my best seller',
];
const STYLES = [
  ['Clean white background', 'Professional e-commerce product photo on a clean white background, soft studio lighting. Product: '],
  ['Lifestyle scene', 'Realistic lifestyle photo showing the product being used in a bright Indian home. Product: '],
  ['Festive banner', 'Festive Diwali sale banner with warm lights and diyas, space on one side. Product: '],
  ['Social media post', 'Eye-catching Instagram post design with bold colours. Product: '],
];

export default function GeminiPanel({ open, onClose }) {
  const [status, setStatus] = useState(null);
  const [tab, setTab] = useState('ask');
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [store, setStore] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [aspect, setAspect] = useState('1:1');
  const [sku, setSku] = useState('');
  const [products, setProducts] = useState([]);
  const [images, setImages] = useState([]);
  const chat = useAction();
  const img = useAction();
  const end = useRef();

  useEffect(() => {
    if (!open) return;
    api('/gemini/status').then(setStatus).catch(() => setStatus({ configured: false }));
  }, [open]);
  useEffect(() => {
    if (open && tab === 'image' && !products.length) {
      api('/products').then((d) => setProducts(d.rows.filter((p) => p.imageUrl))).catch(() => {});
    }
  }, [open, tab]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, chat.busy]);

  const send = (text) => {
    const q = (text ?? input).trim();
    if (!q || chat.busy) return;
    const next = [...msgs, { role: 'user', text: q }];
    setMsgs(next);
    setInput('');
    chat.run(async () => {
      const r = await api('/gemini/chat', { method: 'POST', body: { messages: next, includeStore: store } });
      setMsgs([...next, { role: 'model', text: r.text }]);
    });
  };

  const generate = () =>
    img.run(async () => {
      const r = await api('/gemini/image', { method: 'POST', body: { prompt, aspect, sku: sku || undefined } });
      setImages((x) => [{ src: `data:${r.mimeType};base64,${r.data}`, mime: r.mimeType, prompt, at: Date.now() }, ...x].slice(0, 8));
    });

  if (!open) return null;
  const ready = status?.configured;

  return (
    <>
      <div className="gem-backdrop" onClick={onClose} />
      <section className="gem-panel" role="dialog" aria-label="Ask Gemini">
        <header className="gem-head">
          <div className="gem-title"><span className="gem-logo"><Icon name="sparkle" size={18} /></span><b>Gemini</b></div>
          <div className="row" style={{ margin: 0, gap: 6 }}>
            {msgs.length > 0 && tab === 'ask' && (
              <button className="icon-btn" title="Clear chat" onClick={() => setMsgs([])}><Icon name="trash" size={16} /></button>
            )}
            <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" size={18} /></button>
          </div>
        </header>

        {!status ? (
          <div className="gem-body muted">Loading…</div>
        ) : !ready ? (
          <div className="gem-body gem-empty">
            <span className="gem-orb"><Icon name="sparkle" size={30} /></span>
            <h3>Connect Gemini</h3>
            <p className="muted">Add your free Gemini API key once in Settings. Then you can ask anything about your store and create product images.</p>
            <Link className="btn primary" to="/settings" onClick={onClose}>Open Settings</Link>
            <a className="small" href={GEMINI_KEY_URL} target="_blank" rel="noreferrer">Get a free key from Google AI Studio</a>
          </div>
        ) : (
          <>
            <div className="tabs" style={{ margin: '0 16px 10px' }}>
              <button className={tab === 'ask' ? 'primary' : ''} onClick={() => setTab('ask')}><Icon name="sparkle" size={15} /> Ask</button>
              <button className={tab === 'image' ? 'primary' : ''} onClick={() => setTab('image')}><Icon name="image" size={15} /> Create image</button>
            </div>

            {tab === 'ask' && (
              <>
                <div className="gem-body">
                  {msgs.length === 0 && (
                    <div className="gem-empty">
                      <span className="gem-orb"><Icon name="sparkle" size={30} /></span>
                      <h3>How can I help with your store?</h3>
                      <div className="gem-chips">{CHIPS.map((c) => <button key={c} onClick={() => send(c)}>{c}</button>)}</div>
                    </div>
                  )}
                  {msgs.map((m, i) => (
                    <div key={i} className={'bubble ' + m.role}>{m.role === 'model' ? <Md text={m.text} /> : m.text}</div>
                  ))}
                  {chat.busy && <div className="bubble model"><span className="typing"><i /><i /><i /></span></div>}
                  <ErrorBox error={chat.error} />
                  <div ref={end} />
                </div>
                <footer className="gem-foot">
                  <label className="gem-toggle" title="Sends a summary of your products and orders (no customer details) to Google so Gemini can answer about your store.">
                    <input type="checkbox" checked={store} onChange={(e) => setStore(e.target.checked)} /> Include my store data
                  </label>
                  {store && (
                    <div className="small muted">A summary of your products and orders is sent to Google with each question. On the free tier, Google may use it to improve its products.</div>
                  )}
                  <div className="gem-input">
                    <textarea
                      rows={1}
                      value={input}
                      placeholder="Ask anything…"
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                    />
                    <button className="primary send" disabled={chat.busy || !input.trim()} onClick={() => send()} aria-label="Send"><Icon name="send" size={18} /></button>
                  </div>
                </footer>
              </>
            )}

            {tab === 'image' && (
              <div className="gem-body">
                <div className="gem-chips">{STYLES.map(([l, t]) => <button key={l} onClick={() => setPrompt(t)}>{l}</button>)}</div>
                <textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the image you want, for example: a pack of 12 plastic cloth clips hanging on a drying line" />
                <div className="row">
                  <select value={aspect} onChange={(e) => setAspect(e.target.value)} title="Shape">
                    <option value="1:1">Square 1:1</option>
                    <option value="4:5">Portrait 4:5</option>
                    <option value="16:9">Wide 16:9</option>
                    <option value="9:16">Tall 9:16</option>
                  </select>
                  <select className="grow" value={sku} onChange={(e) => setSku(e.target.value)} title="Use one of your product photos as a reference">
                    <option value="">No reference photo</option>
                    {products.map((p) => <option key={p.sku} value={p.sku}>Use photo: {p.title.slice(0, 40)}</option>)}
                  </select>
                </div>
                <button className="primary" style={{ width: '100%' }} disabled={img.busy || prompt.trim().length < 3} onClick={generate}>
                  <Icon name="sparkle" size={16} /> {img.busy ? 'Creating… (up to a minute)' : 'Create image'}
                </button>
                <ErrorBox error={img.error} />
                <div className="gem-gallery">
                  {images.map((g) => (
                    <figure key={g.at}>
                      <img src={g.src} alt={g.prompt} />
                      <figcaption>
                        <a className="btn" href={g.src} download={`gemini-${g.at}.${g.mime.includes('jpeg') ? 'jpg' : 'png'}`}><Icon name="download" size={15} /> Download</a>
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <p className="small muted">AI images are for ideas and marketing. Check them before using them as product photos, since Flipkart expects photos that show the real product.</p>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
