import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowUpRight,
  BadgeCheck,
  Bot,
  Check,
  ChevronRight,
  CircleAlert,
  FileAudio,
  FileImage,
  Link2,
  LoaderCircle,
  MessageCircle,
  Radar,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import './styles.css';

const ACCEPTED = 'image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4';

function scoreTone(score) {
  if (score < 35) return 'danger';
  if (score < 65) return 'warning';
  return 'success';
}

async function errorText(response) {
  try {
    const data = await response.json();
    return typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
  } catch {
    return `Error ${response.status}`;
  }
}

function App() {
  const fileRef = useRef(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [scan, setScan] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [chatBusy, setChatBusy] = useState(false);

  const runScan = async () => {
    if (!text.trim() && !file) {
      setStatus('Add text or attach a file to begin.');
      return;
    }
    const form = new FormData();
    if (text.trim()) form.append('text', text.trim());
    if (file) form.append('file', file);
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/scan', { method: 'POST', body: form });
      if (!response.ok) throw new Error(await errorText(response));
      setScan(await response.json());
      setHistory([]);
    } catch (error) {
      setStatus(`Scan failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const ask = async () => {
    if (!question.trim() || !scan || chatBusy) return;
    const prompt = question.trim();
    setQuestion('');
    setHistory((current) => [...current, { role: 'user', text: prompt }, { role: 'pending', text: 'Thinking...' }]);
    setChatBusy(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: prompt, scan, history }),
      });
      if (!response.ok) throw new Error(await errorText(response));
      const data = await response.json();
      setHistory((current) => [...current.slice(0, -1), { role: 'model', text: data.answer }]);
    } catch (error) {
      setHistory((current) => [...current.slice(0, -1), { role: 'model', text: `Chat failed: ${error.message}`, error: true }]);
    } finally {
      setChatBusy(false);
    }
  };

  const tone = scan ? scoreTone(scan.analysis.trust_score) : 'neutral';
  const fileIcon = file?.type.startsWith('audio') ? <FileAudio size={17} /> : <FileImage size={17} />;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="TrustScan home"><span className="brand-mark"><Radar size={19} /></span><span>Trust<span>Scan</span></span></a>
        <div className="topbar-meta"><span className="status-dot" /> Live analysis engine <span className="topbar-divider" /> <span className="topbar-muted">v0.1</span></div>
      </header>

      <main className="workspace">
        <section className="intro-block reveal">
          <div className="eyebrow"><Sparkles size={14} /> Signal intelligence for the real world</div>
          <h1>Know what you're <em>looking at.</em></h1>
          <p>Turn suspicious messages, claims, links, images, and audio into a clear, evidence-aware read in seconds.</p>
        </section>

        <div className="journey-bar reveal delay-one" aria-label="Scan progress">
          <div className="journey-step active"><span>1</span><strong>Drop a signal</strong></div>
          <div className="journey-line" />
          <div className={`journey-step ${scan ? 'active' : ''}`}><span>2</span><strong>Read the clues</strong></div>
          <div className="journey-line" />
          <div className={`journey-step ${history.length ? 'active' : ''}`}><span>3</span><strong>Ask better questions</strong></div>
        </div>

        <section className="scan-grid reveal delay-one">
          <div className="composer panel">
            <div className="panel-heading"><div><span className="section-kicker">01 / Inspect</span><h2>Bring us a signal</h2></div><span className="secure-label"><Shield size={14} /> Private by design</span></div>
            <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Paste a message, headline, offer, or URL..." aria-label="Content to scan" />
            <div className="composer-footer">
              <button className="upload-zone" type="button" onClick={() => fileRef.current?.click()}>
                <span className="upload-icon">{file ? fileIcon : <Upload size={17} />}</span>
                <span><strong>{file ? file.name : 'Attach image or audio'}</strong><small>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'PNG, JPG, WEBP, MP3, WAV'}</small></span>
                {file ? <X size={16} className="remove-file" onClick={(event) => { event.stopPropagation(); setFile(null); }} /> : <ChevronRight size={17} />}
              </button>
              <input ref={fileRef} hidden type="file" accept={ACCEPTED} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              <button className="scan-button" type="button" onClick={runScan} disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <Search size={18} />} {busy ? 'Reading signal' : 'Run analysis'} <ArrowUpRight size={16} /></button>
            </div>
            {status && <div className="error-line"><CircleAlert size={15} /> {status}</div>}
          </div>

          <aside className="side-note">
            <span className="section-kicker">The TrustScan lens</span>
            <div className="lens-line"><span className="lens-number">01</span><span>Language & intent</span></div>
            <div className="lens-line"><span className="lens-number">02</span><span>Visual & contextual cues</span></div>
            <div className="lens-line"><span className="lens-number">03</span><span>Origin & claims</span></div>
            <div className="aside-foot"><BadgeCheck size={18} /><span>Built to support judgment,<br />not replace it.</span></div>
          </aside>
        </section>

        {scan && <ResultView scan={scan} tone={tone} history={history} question={question} setQuestion={setQuestion} ask={ask} chatBusy={chatBusy} />}
        {!scan && <div className="empty-state reveal delay-two"><div className="empty-icon"><Shield size={22} /></div><div><strong>Your analysis will appear here</strong><span>Start with a message, link, or media file above.</span></div></div>}
      </main>
      <footer className="footer"><span>TrustScan / Human-first verification</span><span>Risk assessment, not proof of truth.</span></footer>
    </div>
  );
}

function ResultView({ scan, tone, history, question, setQuestion, ask, chatBusy }) {
  const { analysis, provenance } = scan;
  return <section className="results reveal delay-two">
    <div className="results-heading"><div><span className="section-kicker">02 / Readout</span><h2>Signal report</h2></div><button className="quiet-button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><RefreshCw size={15} /> New scan</button></div>
    <div className={`score-card ${tone}`}>
      <div className="score-ring"><span>{analysis.trust_score}</span><small>/ 100</small></div>
      <div className="score-copy"><span className="section-kicker">Trust confidence</span><h3>{analysis.verdict}</h3><p>{analysis.summary}</p></div>
      <div className="score-meter"><div className="meter-track"><div className="meter-fill" style={{ width: `${analysis.trust_score}%` }} /></div><div className="meter-labels"><span>High risk</span><span>Needs context</span><span>Looks sound</span></div></div>
    </div>
    <div className="detail-grid">
      <ReportList title="Red flags" kicker="Attention points" items={analysis.red_flags} />
      <ReportList title="Claims to verify" kicker="Open questions" items={analysis.claims_to_verify} claims />
      <div className="report-panel provenance-panel"><div className="panel-heading compact"><div><span className="section-kicker">Origin trail</span><h3>What we found</h3></div><Link2 size={18} /></div><p>{provenance?.summary ?? 'Origin checking was unavailable for this scan.'}</p>{provenance?.sources?.length > 0 && <div className="source-list">{provenance.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer"><span>{source.title}</span><ArrowUpRight size={14} /></a>)}</div>}</div>
      <ChatPanel history={history} question={question} setQuestion={setQuestion} ask={ask} chatBusy={chatBusy} />
    </div>
  </section>;
}

function ReportList({ title, kicker, items, claims = false }) {
  return <div className="report-panel"><div className="panel-heading compact"><div><span className="section-kicker">{kicker}</span><h3>{title}</h3></div><span className="count-badge">{items.length}</span></div>{items.length ? <div className={claims ? 'claim-list' : 'flag-list'}>{items.map((item, index) => claims ? <div className="claim" key={item}><span>0{index + 1}</span><p>{item}</p></div> : <div className={`flag ${item.severity}`} key={`${item.category}-${index}`}><span className="flag-tag">{item.category} / {item.severity}</span><p>{item.detail}</p></div>)}</div> : <div className="nothing"><Check size={16} /> No red flags found</div>}</div>;
}

function ChatPanel({ history, question, setQuestion, ask, chatBusy }) {
  return <div className="report-panel chat-panel"><div className="panel-heading compact"><div><span className="section-kicker">Ask the model</span><h3>Make it make sense</h3></div><MessageCircle size={18} /></div>{history.length === 0 ? <div className="chat-empty"><Bot size={22} /><span>Ask why this was flagged, or how to spot similar signals next time.</span></div> : <div className="messages">{history.map((message, index) => <div className={`message ${message.role} ${message.error ? 'message-error' : ''}`} key={`${message.role}-${index}`}>{message.role === 'user' && <span className="message-label">You</span>}{message.role !== 'user' && <span className="message-label">TrustScan</span>}<p>{message.text}</p></div>)}</div>}<form className="chat-form" onSubmit={(event) => { event.preventDefault(); ask(); }}><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about this report..." /><button aria-label="Send question" disabled={chatBusy || !question.trim()}>{chatBusy ? <LoaderCircle className="spin" size={16} /> : <ArrowUpRight size={17} />}</button></form></div>;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
