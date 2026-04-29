// client/src/App.jsx
import React, { useState } from 'react';

export default function App() {
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [code, setCode] = useState({ html: '', css: '', js: '' });
  const [active, setActive] = useState('html');

  const handleClone = async () => {
    setStatus('Cloning...');
    setCode({ html: '', css: '', js: '' });
    try {
      const res = await fetch('http://localhost:5000/api/clone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg);
      }
      const data = await res.json();
      setCode(data);
      setActive('html');
      setStatus('Clone complete!');
    } catch (err) {
      setStatus('Failed: ' + err.message);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: 'auto', padding: 24 }}>
      <h1>Agentic Website Cloner</h1>
      <input
        style={{ width: 400, padding: 10, fontSize: 16 }}
        value={url}
        onChange={e => setUrl(e.target.value)}
        placeholder="Enter website URL, e.g. https://www.example.com"
      />
      <button style={{ padding: '10px 16px', marginLeft: 12 }} onClick={handleClone} disabled={!url}>
        Clone Website
      </button>
      <div style={{ marginTop: 16, color: '#42c284' }}><b>Status: </b>{status}</div>
      {(code.html || code.css || code.js) && (
        <>
          <div style={{ marginTop: 24 }}>
            <button onClick={() => setActive('html')} disabled={active==='html'}>HTML</button>
            <button onClick={() => setActive('css')} disabled={active==='css'} style={{ marginLeft: 12 }}>CSS</button>
            <button onClick={() => setActive('js')} disabled={active==='js'} style={{ marginLeft: 12 }}>JavaScript</button>
          </div>
          <textarea
            style={{
              width: '100%', minHeight: 400, marginTop: 16, fontFamily: 'monospace', fontSize: 15,
              border: '1px solid #ccc', borderRadius: 4, background: '#222', color: '#fff'
            }}
            value={code[active]}
            readOnly
          />
        </>
      )}
    </div>
  );
}
