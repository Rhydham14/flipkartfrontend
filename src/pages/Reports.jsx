import { useState } from 'react';
import { fkCall } from '../api';
import { ErrorBox, Json, useAction } from '../components/ui.jsx';

export default function Reports() {
  const [type, setType] = useState('');
  const [body, setBody] = useState('{}');
  const [reportId, setReportId] = useState('');
  const [res, setRes] = useState(null);
  const a = useAction();

  const request = () =>
    a.run(async () => {
      let parsed;
      try { parsed = JSON.parse(body); } catch { throw new Error('Body is not valid JSON'); }
      setRes(await fkCall('POST', `/sellers/reports/${encodeURIComponent(type)}`, parsed));
    });
  const detail = () => a.run(async () => setRes(await fkCall('GET', `/sellers/reports/${encodeURIComponent(reportId)}/detail`)));

  return (
    <>
      <h2>Reports</h2>
      <div className="card">
        <h3>Request a report</h3>
        <label>Report type identifier</label>
        <input value={type} onChange={(e) => setType(e.target.value)} />
        <label>Request body</label>
        <textarea className="mono" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="primary" disabled={a.busy || !type} onClick={request}>Request</button>
      </div>
      <div className="card">
        <h3>Check report status</h3>
        <div className="row">
          <input className="grow" placeholder="Report ID" value={reportId} onChange={(e) => setReportId(e.target.value)} />
          <button disabled={a.busy || !reportId} onClick={detail}>Get detail</button>
        </div>
      </div>
      <ErrorBox error={a.error} />
      {res && (
        <div className="card">
          <p><b className={res.status >= 400 ? 'err' : 'ok'}>HTTP {res.status}</b></p>
          <Json data={res.data} />
        </div>
      )}
    </>
  );
}
