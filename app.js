const sample = `BUNDLED JOB LOG
Requested: HPPRINTER86-2820919
Requested: HPPRINTER86-2820921
Requested: HPPRINTER86-2820923
Requested: HPPRINTER86-2820925
Requested: HPPRINTER86-2820927
Transferred: AUDIT_CA024013G_48.pdf
Transferred: AUDIT_CA0240200_20.pdf
Transferred: AUDIT_CA024053A_48.pdf
Bytes: 6.83 MB
Duration: 1s`;

const $ = id => document.getElementById(id);
const unique = values => [...new Set(values.filter(Boolean))];

function parseLog(text) {
  let requests = [],
    files = [],
    bytes = '—',
    duration = '—';
  try {
    const data = JSON.parse(text);
    const asArray = value => Array.isArray(value) ? value : [];
    requests = asArray(data.requests || data.requestIds || data.request_ids || data.requested).map(item => typeof item === 'object' ? (item.id || item.requestId || item.request_id) : String(item));
    files = asArray(data.files || data.transferredFiles || data.transferred_files || data.transferred).map(item => typeof item === 'object' ? (item.name || item.filename || item.file) : String(item));
    const size = data.bytes ?? data.totalBytes ?? data.total_bytes;
    if (size != null) bytes = typeof size === 'number' ? formatBytes(size) : String(size);
    if (data.duration != null) duration = typeof data.duration === 'number' ? `${data.duration}s` : String(data.duration);
  } catch (_) {
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const requestMatch = line.match(/\b(?:request(?:ed)?(?:\s+(?:id|job))?|job\s+id)\s*[:=#]\s*["']?([^\s,"'\]]+)/i);
      if (requestMatch) requests.push(requestMatch[1]);
      else if (/\bHPPRINTER[\w-]+/i.test(line)) requests.push(...(line.match(/\bHPPRINTER[\w-]+/gi) || []));
      const fileMatches = line.match(/[\w.\-]+\.(?:pdf|ps|prn|pcl|tiff?|png|jpe?g)\b/gi);
      if (fileMatches) files.push(...fileMatches);
      const byteMatch = line.match(/\b(?:total\s+)?(?:bytes|size)\s*[:=]\s*([\d,.]+\s*(?:[KMGT]?B)?)/i);
      if (byteMatch) bytes = byteMatch[1].trim();
      const durationMatch = line.match(/\b(?:duration|elapsed)\s*[:=]\s*([^,;]+)/i);
      if (durationMatch) duration = durationMatch[1].trim();
    }
  }
  return {
    requests: unique(requests),
    files: unique(files),
    bytes,
    duration
  };
}

function formatBytes(value) {
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value / 1024,
    i = 0;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(2)} ${units[i]}`;
}

function renderList(id, items, emptyMessage) {
  const list = $(id);
  list.replaceChildren();
  if (!items.length) {
    const item = document.createElement('li');
    item.className = 'border-t border-[var(--color-border)] py-[12px] text-[var(--color-muted)]';
    item.textContent = emptyMessage;
    list.appendChild(item);
    return;
  }
  items.forEach(value => {
    const item = document.createElement('li');
    item.className = 'break-all border-t border-[var(--color-border)] py-[11px] leading-[19px]';
    item.textContent = value;
    list.appendChild(item);
  });
}

function audit(text) {
  const {
    requests,
    files,
    bytes,
    duration
  } = parseLog(text);
  const hasData = requests.length > 0 || files.length > 0;
  const success = hasData && requests.length === files.length;
  $('requested-count').textContent = requests.length;
  $('transferred-count').textContent = files.length;
  $('bytes').textContent = bytes;
  $('duration').textContent = duration;
  $('requests-title').textContent = `Request IDs (${requests.length})`;
  $('files-title').textContent = `Transferred files (${files.length})`;
  renderList('requests-list', requests, 'No request IDs found.');
  renderList('files-list', files, 'No transferred files found.');
  $('status-title').textContent = success ? 'Verification passed' : hasData ? 'Verification failed' : 'No log data found';
  $('status-message').textContent = success ?
    `Request count (${requests.length}) matches transferred file count (${files.length}).` :
    hasData ? `Request count (${requests.length}) differs from transferred file count (${files.length}). Filenames cannot be matched.` :
    'No request IDs or transferred files were found. Check the log and try again.';
  $('status-icon').textContent = success ? '✓' : '!';
  $('status').style.backgroundColor = success ? 'var(--color-success-bg)' : 'var(--color-danger-bg)';
  $('status').style.borderColor = success ? 'var(--color-success)' : 'var(--color-danger-border)';
  $('status-icon').style.backgroundColor = success ? 'var(--color-success)' : 'var(--color-danger)';
}

$('open-button').addEventListener('click', () => $('file-input').click());
$('file-input').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    $('log-input').value = text;
    audit(text);
  } catch (_) {
    $('status-title').textContent = 'Unable to open log';
    $('status-message').textContent = 'Please try opening the file again, or paste its contents below.';
  }
  event.target.value = '';
});
$('sample-button').addEventListener('click', () => {
  $('log-input').value = sample;
  audit(sample);
});
$('audit-button').addEventListener('click', () => audit($('log-input').value));
$('log-input').value = sample;
audit(sample);
