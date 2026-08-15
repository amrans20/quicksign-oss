/*
  monitor-38-47-85-28.cjs -> The versioned file name exists only in my local folder. On the production server, I always manually remove the version number from the file name.
  Release notes
  - 1.0.0 Remote Server (38.47.85.28) Monitoring Feature Module.
          Executes SSH queries via sshpass, manages Approach B Compact Tuple JSON
          history database (history-38-47-85-28.json) capped at 3,000 items with
          1-by-1 FIFO rotation, dispatches stateful alerts & 7:00 AM WIB reports,
          and exposes Telegram commands /livecheck_38, /24hsummary_38, /alltime_38.
  - 1.0.1 Refactor command names: /livecheck_38 (live), /24hsummary_38 (24h report), /alltime_38.
  - 1.0.2 Refactor FIFO rotation to slice(), fix CPU regex for integer outputs, safe metric min/max reduce, and Intl 7 AM WIB date check.
  - 1.0.3 Remove alias commands (/status_38, /report_38) from Telegram Bot menu.
  - 1.0.4 Add multi-parameter threshold evaluation (CPU, RAM, Swap, Disk, Load, Conn, Latency) with 2-check consecutive breach rule, deduplicated alerts, and automatic recovery notices.

=============================================================================
CODE ANATOMY & SEARCHABLE SECTIONS
=============================================================================
[SECTION:CONFIG]              Paths, SSH credentials, thresholds, and state flags.
[SECTION:COMPACT_STORAGE]     Approach B tuple JSON schema, atomic disk save & FIFO rotation.
[SECTION:SSH_ENGINE]          Remote SSH command execution and response capture.
[SECTION:HEALTH_EVALUATOR]    Metrics extractor, health evaluator, and report renderers.
[SECTION:FEATURE_EXPORTS]     Standard feature module contract and command handlers.
=============================================================================
*/

'use strict';

const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

// === [SECTION:CONFIG] ===
const DEFAULT_HOST = '38.47.85.28';
const DEFAULT_PORT = 22;
const DEFAULT_USER = 'admbot1';
const HISTORY_FILE_PATH = path.join(__dirname, 'history-38-47-85-28.json');
const MAX_DATA_POINTS = 3000; // ~30 days @ 15-min intervals + manual checks
const DEFAULT_INTERVAL_MINUTES = 15;

// Global state tracking
let lastState = 'UNKNOWN'; // 'UNKNOWN' | 'HEALTHY' | 'SSH_ERROR'
let lastCheckResult = null;
let watcherIntervalTimer = null;
let dailyCronIntervalTimer = null;
let lastDailyReportDate = null;

// Multi-parameter thresholds (Warning & Critical levels tuned to 38.47.85.28 baseline)
const THRESHOLDS = Object.freeze({
  cpu:  { warn: 60,   crit: 85,    unit: '%',    label: 'CPU Usage' },
  ram:  { warn: 70,   crit: 85,    unit: '%',    label: 'RAM Memory (Actual)' },
  swap: { warn: 30,   crit: 70,    unit: '%',    label: 'Swap Memory' },
  disk: { warn: 80,   crit: 90,    unit: '%',    label: 'Disk Usage (/)' },
  l1:   { warn: 3.0,  crit: 6.0,   unit: '',     label: 'System Load (1m)' },
  conn: { warn: 50,   crit: 150,   unit: ' TCP', label: 'Active Connections' },
  lat:  { warn: 5000, crit: 10000, unit: ' ms',  label: 'SSH Latency' }
});

// Stateful consecutive breach tracker per metric
const metricBreachState = {
  cpu:  { breachCount: 0, alertLevel: 'NORMAL' },
  ram:  { breachCount: 0, alertLevel: 'NORMAL' },
  swap: { breachCount: 0, alertLevel: 'NORMAL' },
  disk: { breachCount: 0, alertLevel: 'NORMAL' },
  l1:   { breachCount: 0, alertLevel: 'NORMAL' },
  conn: { breachCount: 0, alertLevel: 'NORMAL' },
  lat:  { breachCount: 0, alertLevel: 'NORMAL' }
};

// Approach B Compact Array Tuple Column Map
// [ts, cpu, ram, swap, disk, l1, l5, l15, conn, lat, up, ok]
const COLS = Object.freeze(['ts', 'cpu', 'ram', 'swap', 'disk', 'l1', 'l5', 'l15', 'conn', 'lat', 'up', 'ok']);

// === [SECTION:COMPACT_STORAGE] ===
let memoryDb = {
  cols: [...COLS],
  data: []
};

function loadHistoryDatabase() {
  try {
    if (fs.existsSync(HISTORY_FILE_PATH)) {
      const raw = fs.readFileSync(HISTORY_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.data)) {
        memoryDb.data = parsed.data;
        // Trim if existing file exceeds MAX_DATA_POINTS
        if (memoryDb.data.length > MAX_DATA_POINTS) {
          memoryDb.data = memoryDb.data.slice(-MAX_DATA_POINTS);
        }
      }
    }
  } catch (err) {
    console.error('Warning: Failed to load history-38-47-85-28.json:', err.message);
  }
}

function saveHistoryDatabase() {
  try {
    const tmpPath = HISTORY_FILE_PATH + '.tmp';
    const payload = JSON.stringify(memoryDb);
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, HISTORY_FILE_PATH);
  } catch (err) {
    console.error('Error saving history-38-47-85-28.json:', err.message);
  }
}

function pushDataTuple(tuple) {
  if (!Array.isArray(tuple) || tuple.length !== COLS.length) return;
  memoryDb.data.push(tuple);
  if (memoryDb.data.length > MAX_DATA_POINTS) {
    memoryDb.data = memoryDb.data.slice(-MAX_DATA_POINTS); // Strict FIFO rotation
  }
  saveHistoryDatabase();
}

// Initial DB load on module import
loadHistoryDatabase();

// === [SECTION:SSH_ENGINE] ===
function fetchRemoteServerMetrics(config) {
  return new Promise((resolve) => {
    const host = config.host || DEFAULT_HOST;
    const port = config.port || DEFAULT_PORT;
    const user = config.user || DEFAULT_USER;
    const password = config.password || '';

    // Single composite remote command
    const remoteCmd = 'top -bn1 | head -n 5; free -m; df -h /; cat /proc/loadavg; ss -s 2>/dev/null || netstat -ant 2>/dev/null | wc -l; cat /proc/uptime';

    const startTime = Date.now();
    const env = Object.assign({}, process.env, { SSHPASS: password });
    const sshArgs = [
      '-e', 'ssh',
      '-p', String(port),
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'UserKnownHostsFile=/dev/null',
      '-o', 'GlobalKnownHostsFile=/dev/null',
      '-o', 'ConnectTimeout=15',
      `${user}@${host}`,
      remoteCmd
    ];

    execFile('sshpass', sshArgs, { env, timeout: 20000 }, (error, stdout, stderr) => {
      const latencyMs = Date.now() - startTime;
      if (error) {
        // Direct SSH fallback attempt (e.g. if SSH keys are configured)
        const directSshArgs = [
          '-p', String(port),
          '-o', 'StrictHostKeyChecking=no',
          '-o', 'UserKnownHostsFile=/dev/null',
          '-o', 'GlobalKnownHostsFile=/dev/null',
          '-o', 'ConnectTimeout=15',
          '-o', 'BatchMode=yes',
          `${user}@${host}`,
          remoteCmd
        ];
        execFile('ssh', directSshArgs, { timeout: 20000 }, (fallbackErr, fallbackStdout) => {
          const fallbackLatencyMs = Date.now() - startTime;
          if (fallbackErr) {
            const detail = (error.message || stderr || fallbackErr.message || 'SSH connection failed').trim();
            return resolve({
              success: false,
              latencyMs: fallbackLatencyMs,
              error: detail,
              rawOutput: null
            });
          }
          resolve({
            success: true,
            latencyMs: fallbackLatencyMs,
            error: null,
            rawOutput: fallbackStdout
          });
        });
        return;
      }
      resolve({
        success: true,
        latencyMs,
        error: null,
        rawOutput: stdout
      });
    });
  });
}

// === [SECTION:HEALTH_EVALUATOR] ===
function parseMetricsOutput(rawOutput) {
  let cpu = 0.0;
  let ram = 0.0;
  let swap = 0.0;
  let disk = 0.0;
  let l1 = 0.0;
  let l5 = 0.0;
  let l15 = 0.0;
  let conn = 0;
  let up = 0;

  if (!rawOutput || typeof rawOutput !== 'string') {
    return { cpu, ram, swap, disk, l1, l5, l15, conn, up };
  }

  const lines = rawOutput.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();

    // Parse CPU % from top output: "%Cpu(s): 12.4 us,  2.1 sy..." or integer e.g. "12 us, 2 sy"
    if (trimmed.includes('%Cpu(s):') || trimmed.includes('CPU:')) {
      const match = trimmed.match(/([0-9]+(?:\.[0-9]+)?)\s*us/) || trimmed.match(/([0-9]+(?:\.[0-9]+)?)\s*user/);
      const syMatch = trimmed.match(/([0-9]+(?:\.[0-9]+)?)\s*sy/) || trimmed.match(/([0-9]+(?:\.[0-9]+)?)\s*sys/);
      const usVal = match ? parseFloat(match[1]) : 0;
      const syVal = syMatch ? parseFloat(syMatch[1]) : 0;
      cpu = Math.round((usVal + syVal) * 10) / 10;
    }

    // Parse RAM from free -m ("Mem:") or top ("MiB Mem" / "KiB Mem")
    if (trimmed.includes('Mem:') || trimmed.includes('Mem :')) {
      const parts = trimmed.split(/\s+/);
      const totalMatch = trimmed.match(/([0-9]+\.?[0-9]*)\s*total/i) || (parts[0].includes('Mem') && parts[1]);
      const availMatch = trimmed.match(/([0-9]+\.?[0-9]*)\s*avail/i);
      const usedMatch = trimmed.match(/([0-9]+\.?[0-9]*)\s*used/i);

      let total = totalMatch ? parseFloat(typeof totalMatch === 'string' ? totalMatch : totalMatch[1]) : 0;
      let avail = availMatch ? parseFloat(availMatch[1]) : NaN;

      if (!total && parts.length >= 4) {
        total = parseFloat(parts[1]);
        avail = parseFloat(parts[parts.length - 1]);
      }

      if (total > 0 && !isNaN(avail)) {
        ram = Math.round(((total - avail) / total) * 1000) / 10;
      } else if (total > 0 && usedMatch) {
        const used = parseFloat(usedMatch[1]);
        ram = Math.round((used / total) * 1000) / 10;
      }
    }

    // Also check for "avail Mem" if on separate line in top output
    if (trimmed.includes('avail Mem') && ram === 0) {
      const availMatch = trimmed.match(/([0-9]+\.?[0-9]*)\s*avail Mem/i);
      const totalMatch = rawOutput.match(/([0-9]+\.?[0-9]*)\s*total/i);
      if (availMatch && totalMatch) {
        const avail = parseFloat(availMatch[1]);
        const total = parseFloat(totalMatch[1]);
        if (total > 0) {
          ram = Math.round(((total - avail) / total) * 1000) / 10;
        }
      }
    }

    // Parse Swap from free -m: "Swap: 2047 0 2047"
    if (trimmed.startsWith('Swap:') || trimmed.startsWith('MiB Swap:') || trimmed.startsWith('KiB Swap:')) {
      const parts = trimmed.split(/\s+/);
      const totalMatch = trimmed.match(/([0-9]+\.?[0-9]*)\s*total/i);
      const usedMatch = trimmed.match(/([0-9]+\.?[0-9]*)\s*used/i);

      if (totalMatch && usedMatch) {
        const swapTotal = parseFloat(totalMatch[1]);
        const swapUsed = parseFloat(usedMatch[1]);
        if (swapTotal > 0) {
          swap = Math.round((swapUsed / swapTotal) * 1000) / 10;
        }
      } else if (parts.length >= 4) {
        const swapTotal = parseFloat(parts[1]);
        const swapUsed = parseFloat(parts[2]);
        if (swapTotal > 0 && !isNaN(swapUsed)) {
          swap = Math.round((swapUsed / swapTotal) * 1000) / 10;
        }
      }
    }

    // Parse Disk Usage % from df -h /: "/dev/sda1       49G   18G   29G   39% /"
    if (trimmed.endsWith(' /') || (trimmed.includes('/') && trimmed.includes('%'))) {
      const match = trimmed.match(/([0-9]+)%/);
      if (match) {
        disk = parseFloat(match[1]);
      }
    }

    // Parse Load Average from /proc/loadavg: "0.15 0.22 0.18 1/240 12345"
    if (/^[0-9]+\.[0-9]+\s+[0-9]+\.[0-9]+\s+[0-9]+\.[0-9]+/.test(trimmed)) {
      const parts = trimmed.split(/\s+/);
      if (parts.length >= 3) {
        l1 = parseFloat(parts[0]);
        l5 = parseFloat(parts[1]);
        l15 = parseFloat(parts[2]);
      }
    }

    // Parse active connections from ss -s or netstat wc -l
    if (trimmed.startsWith('TCP:') || trimmed.startsWith('Total:')) {
      const match = trimmed.match(/estab\s+([0-9]+)/i) || trimmed.match(/([0-9]+)\s+estab/i);
      if (match) conn = parseInt(match[1], 10);
    } else if (/^\d+$/.test(trimmed) && conn === 0) {
      conn = parseInt(trimmed, 10);
    }

    // Parse Uptime from /proc/uptime: "1231200.45 2450000.12"
    if (/^[0-9]+\.[0-9]+\s+[0-9]+\.[0-9]+$/.test(trimmed)) {
      const parts = trimmed.split(/\s+/);
      up = Math.floor(parseFloat(parts[0]));
    }
  }

  return { cpu, ram, swap, disk, l1, l5, l15, conn, up };
}

async function evaluateServerHealth(config) {
  const ts = Date.now();
  const res = await fetchRemoteServerMetrics(config);

  if (!res.success) {
    const errorTuple = [ts, 0, 0, 0, 0, 0, 0, 0, 0, res.latencyMs, 0, 0];
    pushDataTuple(errorTuple);
    return {
      status: 'SSH_ERROR',
      summary: `SSH Connection Failed: ${res.error}`,
      tuple: errorTuple,
      latencyMs: res.latencyMs,
      checkedAt: new Date(ts).toISOString()
    };
  }

  const m = parseMetricsOutput(res.rawOutput);
  const tuple = [ts, m.cpu, m.ram, m.swap, m.disk, m.l1, m.l5, m.l15, m.conn, res.latencyMs, m.up, 1];
  pushDataTuple(tuple);

  return {
    status: 'HEALTHY',
    summary: 'Server 38.47.85.28 is online and healthy.',
    metrics: m,
    tuple,
    latencyMs: res.latencyMs,
    checkedAt: new Date(ts).toISOString()
  };
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatUptime(seconds) {
  if (!seconds || seconds <= 0) return 'N/A';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  parts.push(`${m}m`);
  return parts.join(' ');
}

function renderLiveStatusCard(evalResult, isManual = false) {
  const timeStr = escapeHtml(new Date(evalResult.checkedAt).toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' }) + ' WIB');

  if (evalResult.status === 'HEALTHY') {
    const m = evalResult.metrics;
    return [
      `<b>🖥️ SERVER STATUS: 38.47.85.28</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      `<b>Status:</b> 🟢 ONLINE &amp; HEALTHY`,
      `<b>SSH Latency:</b> <code>${evalResult.latencyMs} ms</code>`,
      `<b>Uptime:</b> <code>${formatUptime(m.up)}</code>`,
      ``,
      `<b>📊 CURRENT METRICS:</b>`,
      `• <b>CPU Usage:</b> <code>${m.cpu}%</code>`,
      `• <b>RAM Memory:</b> <code>${m.ram}%</code> <i>(Real App RAM)</i>`,
      `• <b>Swap Memory:</b> <code>${m.swap}%</code>`,
      `• <b>Disk Usage (/):</b> <code>${m.disk}%</code>`,
      `• <b>Load Avg:</b> <code>${m.l1}, ${m.l5}, ${m.l15}</code>`,
      `• <b>Active Connections:</b> <code>${m.conn} TCP</code>`,
      ``,
      `<b>Timestamp:</b> <i>${timeStr}</i>`,
      isManual ? `<i>(Manual On-Demand Check)</i>` : ''
    ].filter(Boolean).join('\n');
  }

  // SSH_ERROR
  return [
    `<b>🚨 CRITICAL ALERT: SERVER UNREACHABLE</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<b>Host:</b> <code>38.47.85.28:22</code> (admbot1)`,
    `<b>Status:</b> ❌ SSH Connection Failed`,
    `<b>Error:</b> <code>${escapeHtml(evalResult.summary)}</code>`,
    `<b>Timestamp:</b> <i>${timeStr}</i>`,
    `<b>Action Required:</b> Please check server power, network connectivity, and SSH service.`
  ].join('\n');
}

function evaluateMetricLevel(val, config) {
  if (typeof val !== 'number' || isNaN(val)) return 'NORMAL';
  if (val >= config.crit) return 'CRITICAL';
  if (val >= config.warn) return 'WARNING';
  return 'NORMAL';
}

function evaluateAllMetricBreaches(metrics, latencyMs) {
  const currentValues = {
    cpu:  metrics.cpu,
    ram:  metrics.ram,
    swap: metrics.swap,
    disk: metrics.disk,
    l1:   metrics.l1,
    conn: metrics.conn,
    lat:  latencyMs
  };

  const evalResult = {};
  for (const key of Object.keys(THRESHOLDS)) {
    const val = currentValues[key];
    const level = evaluateMetricLevel(val, THRESHOLDS[key]);
    evalResult[key] = { value: val, level };
  }
  return evalResult;
}

function renderMetricAlertCard(metricKey, val, level, isEscalation = false) {
  const cfg = THRESHOLDS[metricKey];
  const timeStr = escapeHtml(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' }) + ' WIB');
  const icon = level === 'CRITICAL' ? '🚨' : '⚠️';
  const levelText = level === 'CRITICAL' ? 'CRITICAL THRESHOLD BREACH' : 'WARNING THRESHOLD BREACH';
  const header = isEscalation ? `${icon} <b>ALERT ESCALATION: ${cfg.label.toUpperCase()}</b>` : `${icon} <b>${levelText}: ${cfg.label.toUpperCase()}</b>`;
  const threshVal = level === 'CRITICAL' ? `${cfg.crit}${cfg.unit}` : `${cfg.warn}${cfg.unit}`;

  return [
    header,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<b>Host:</b> <code>38.47.85.28</code>`,
    `<b>Metric:</b> ${cfg.label}`,
    `<b>Current Value:</b> <code>${val}${cfg.unit}</code> <i>(Threshold: ${threshVal})</i>`,
    `<b>Status:</b> ${level === 'CRITICAL' ? '🔴 CRITICAL' : '🟡 WARNING'} (Confirmed 2 consecutive checks)`,
    `<b>Timestamp:</b> <i>${timeStr}</i>`,
    `<b>Action:</b> Please inspect processes and resource allocation on host.`
  ].join('\n');
}

function renderMetricRecoveryCard(metricKey, val) {
  const cfg = THRESHOLDS[metricKey];
  const timeStr = escapeHtml(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' }) + ' WIB');

  return [
    `<b>✅ METRIC RECOVERY: ${cfg.label.toUpperCase()}</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<b>Host:</b> <code>38.47.85.28</code>`,
    `<b>Metric:</b> ${cfg.label}`,
    `<b>Current Value:</b> <code>${val}${cfg.unit}</code> <i>(Below Warning ${cfg.warn}${cfg.unit})</i>`,
    `<b>Status:</b> 🟢 NORMAL`,
    `<b>Timestamp:</b> <i>${timeStr}</i>`
  ].join('\n');
}

function calculateDataStats(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null;

  const validRows = rows.filter(r => r && r[11] === 1); // Only OK rows for metric math
  const totalCount = rows.length;
  const okCount = validRows.length;
  const uptimePct = Math.round((okCount / totalCount) * 1000) / 10;

  if (validRows.length === 0) {
    return {
      totalCount,
      okCount,
      uptimePct,
      cpu: { avg: 0, max: 0, min: 0 },
      ram: { avg: 0, max: 0, min: 0 },
      swap: { avg: 0, max: 0, min: 0 },
      disk: { avg: 0, max: 0, min: 0 },
      l1: { avg: 0, max: 0, min: 0 },
      conn: { avg: 0, max: 0, min: 0 },
      lat: { avg: 0, max: 0, min: 0 }
    };
  }

  function getMetricStats(idx) {
    const vals = validRows.map(r => r[idx]).filter(v => typeof v === 'number' && !isNaN(v));
    if (vals.length === 0) return { avg: 0, max: 0, min: 0 };
    const sum = vals.reduce((a, b) => a + b, 0);
    const avg = Math.round((sum / vals.length) * 10) / 10;
    const max = vals.reduce((a, b) => Math.max(a, b), -Infinity);
    const min = vals.reduce((a, b) => Math.min(a, b), Infinity);
    return { avg, max, min };
  }

  return {
    totalCount,
    okCount,
    uptimePct,
    cpu: getMetricStats(1),
    ram: getMetricStats(2),
    swap: getMetricStats(3),
    disk: getMetricStats(4),
    l1: getMetricStats(5),
    conn: getMetricStats(8),
    lat: getMetricStats(9)
  };
}

function renderSummaryCard(title, stats, timeWindowLabel) {
  const timeStr = escapeHtml(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' }) + ' WIB');

  if (!stats) {
    return `<b>${title}</b>\n━━━━━━━━━━━━━━━━━━━━━━\n⚠️ <i>No monitoring history data available yet.</i>`;
  }

  const statusEmoji = stats.uptimePct >= 99 ? '🟢' : stats.uptimePct >= 90 ? '🟡' : '🔴';

  return [
    `<b>${title}</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `<b>Period:</b> ${timeWindowLabel} (${stats.totalCount} Data Points)`,
    `<b>Uptime Status:</b> ${statusEmoji} <code>${stats.uptimePct}%</code> (${stats.okCount}/${stats.totalCount} checks OK)`,
    ``,
    `<b>📈 CPU USAGE:</b>`,
    `• Avg: <code>${stats.cpu.avg}%</code>  |  Max: <code>${stats.cpu.max}%</code>  |  Min: <code>${stats.cpu.min}%</code>`,
    ``,
    `<b>🧠 RAM MEMORY (Actual):</b>`,
    `• Avg: <code>${stats.ram.avg}%</code>  |  Max: <code>${stats.ram.max}%</code>  |  Min: <code>${stats.ram.min}%</code>`,
    ``,
    `<b>💾 SWAP MEMORY:</b>`,
    `• Avg: <code>${stats.swap.avg}%</code>  |  Max: <code>${stats.swap.max}%</code>  |  Min: <code>${stats.swap.min}%</code>`,
    ``,
    `<b>💽 DISK USAGE (/):</b>`,
    `• Avg: <code>${stats.disk.avg}%</code>  |  Max: <code>${stats.disk.max}%</code>  |  Min: <code>${stats.disk.min}%</code>`,
    ``,
    `<b>⚡ SYSTEM LOAD (1m):</b>`,
    `• Avg: <code>${stats.l1.avg}</code>  |  Max: <code>${stats.l1.max}</code>  |  Min: <code>${stats.l1.min}</code>`,
    ``,
    `<b>🌐 ACTIVE CONNECTIONS:</b>`,
    `• Avg: <code>${stats.conn.avg} TCP</code>  |  Max: <code>${stats.conn.max} TCP</code>  |  Min: <code>${stats.conn.min} TCP</code>`,
    ``,
    `<b>⏱️ SSH LATENCY:</b>`,
    `• Avg: <code>${stats.lat.avg} ms</code>  |  Max: <code>${stats.lat.max} ms</code>  |  Min: <code>${stats.lat.min} ms</code>`,
    ``,
    `<b>Generated:</b> <i>${timeStr}</i>`
  ].join('\n');
}

// === [SECTION:FEATURE_EXPORTS] ===
function createFeature(options) {
  const bot = options.bot;
  const log = options.log || console.log;
  const targetGroupId = options.authorizedGroupId || '-1003644476957';

  const sshConfig = {
    host: process.env.ADM38_HOST || DEFAULT_HOST,
    port: parseInt(process.env.ADM38_PORT || String(DEFAULT_PORT), 10),
    user: process.env.ADM38_USER || DEFAULT_USER,
    password: process.env.PASS_admbot1 || ''
  };

  const checkIntervalMs = DEFAULT_INTERVAL_MINUTES * 60 * 1000;

  async function runPeriodicCheck() {
    log('Running periodic health check for 38.47.85.28...');
    const result = await evaluateServerHealth(sshConfig);
    lastCheckResult = result;

    const previousState = lastState;
    lastState = result.status;

    log(`38.47.85.28 Health Check complete. Previous: ${previousState}, New: ${result.status}`);

    // Stateful Notification Logic: Alert on degradation, notify recovery
    if (previousState !== 'UNKNOWN' && previousState !== result.status) {
      if (result.status === 'SSH_ERROR') {
        const alertMsg = renderLiveStatusCard(result, false);
        try {
          await bot.sendMessage(targetGroupId, alertMsg, { parse_mode: 'HTML' });
          log('Dispatched incident alert for 38.47.85.28 to Telegram.');
        } catch (err) {
          log('Error sending incident alert:', err.message);
        }
      } else if (result.status === 'HEALTHY' && previousState === 'SSH_ERROR') {
        const recoveryMsg = `<b>✅ RECOVERY CONFIRMED</b>\n━━━━━━━━━━━━━━━━━━━━━━\nServer <code>38.47.85.28</code> has recovered and is now HEALTHY.\nSSH Latency: <code>${result.latencyMs} ms</code>`;
        try {
          await bot.sendMessage(targetGroupId, recoveryMsg, { parse_mode: 'HTML' });
          log('Dispatched recovery notice for 38.47.85.28 to Telegram.');
        } catch (err) {
          log('Error sending recovery notice:', err.message);
        }
      }
    }

    // Multi-parameter consecutive breach evaluation (2-check rule)
    if (result.status === 'HEALTHY' && result.metrics) {
      const breaches = evaluateAllMetricBreaches(result.metrics, result.latencyMs);

      for (const key of Object.keys(breaches)) {
        const item = breaches[key];
        const state = metricBreachState[key];
        if (!state) continue;

        if (item.level !== 'NORMAL') {
          state.breachCount += 1;
          // Trigger alert on 2nd consecutive breach
          if (state.breachCount >= 2) {
            if (state.alertLevel === 'NORMAL') {
              state.alertLevel = item.level;
              const alertCard = renderMetricAlertCard(key, item.value, item.level, false);
              try {
                await bot.sendMessage(targetGroupId, alertCard, { parse_mode: 'HTML' });
                log(`Dispatched 2-check consecutive ${item.level} alert for metric '${key}' (${item.value}) to Telegram.`);
              } catch (err) {
                log(`Error sending ${key} alert:`, err.message);
              }
            } else if (state.alertLevel === 'WARNING' && item.level === 'CRITICAL') {
              state.alertLevel = 'CRITICAL';
              const escalationCard = renderMetricAlertCard(key, item.value, item.level, true);
              try {
                await bot.sendMessage(targetGroupId, escalationCard, { parse_mode: 'HTML' });
                log(`Dispatched escalation CRITICAL alert for metric '${key}' (${item.value}) to Telegram.`);
              } catch (err) {
                log(`Error sending ${key} escalation alert:`, err.message);
              }
            }
          }
        } else {
          // Metric returned to normal
          if (state.alertLevel !== 'NORMAL') {
            const recoveryCard = renderMetricRecoveryCard(key, item.value);
            try {
              await bot.sendMessage(targetGroupId, recoveryCard, { parse_mode: 'HTML' });
              log(`Dispatched recovery notice for metric '${key}' (${item.value}) to Telegram.`);
            } catch (err) {
              log(`Error sending ${key} recovery notice:`, err.message);
            }
          }
          state.breachCount = 0;
          state.alertLevel = 'NORMAL';
        }
      }
    }
  }

  function checkDaily7AmReport() {
    const now = new Date();
    // Extract Asia/Jakarta (WIB) date, hour, and minute via Intl.DateTimeFormat
    try {
      const dtf = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const parts = dtf.formatToParts(now);
      const partMap = {};
      for (const p of parts) partMap[p.type] = p.value;

      const hour = parseInt(partMap.hour, 10);
      const minute = parseInt(partMap.minute, 10);
      const todayDateStr = `${partMap.year}-${partMap.month}-${partMap.day}`;

      if (hour === 7 && minute === 0 && lastDailyReportDate !== todayDateStr) {
        lastDailyReportDate = todayDateStr;
        log('Triggering Daily 7:00 AM WIB Report for 38.47.85.28...');

        // 24 hours ago timestamp
        const cutoffMs = Date.now() - (24 * 60 * 60 * 1000);
        const last24hRows = memoryDb.data.filter(r => r[0] >= cutoffMs);
        const stats = calculateDataStats(last24hRows);
        const reportCard = renderSummaryCard('📊 DAILY 24-HOUR REPORT (38.47.85.28)', stats, 'Last 24 Hours');

        bot.sendMessage(targetGroupId, reportCard, { parse_mode: 'HTML' })
          .then(() => log('Dispatched Daily 7 AM Report for 38.47.85.28'))
          .catch(err => log('Error sending Daily 7 AM Report:', err.message));
      }
    } catch (err) {
      log('Error evaluating Daily 7 AM report schedule:', err.message);
    }
  }

  async function handleStatus38Command(msg) {
    log(`User ${msg.from ? msg.from.username || msg.from.id : 'unknown'} requested /livecheck_38 command.`);
    try {
      await bot.sendMessage(msg.chat.id, '⏳ <i>Connecting to server 38.47.85.28:22 and extracting metrics...</i>', { parse_mode: 'HTML' });
      const result = await evaluateServerHealth(sshConfig);
      lastCheckResult = result;
      lastState = result.status;
      const card = renderLiveStatusCard(result, true);
      await bot.sendMessage(msg.chat.id, card, { parse_mode: 'HTML' });
    } catch (error) {
      log('Error executing /livecheck_38 command:', error.message);
      await bot.sendMessage(msg.chat.id, `❌ Failed check for 38.47.85.28: <code>${escapeHtml(error.message)}</code>`, { parse_mode: 'HTML' });
    }
  }

  async function handleReport38Command(msg) {
    log(`User ${msg.from ? msg.from.username || msg.from.id : 'unknown'} requested /24hsummary_38 command.`);
    try {
      const cutoffMs = Date.now() - (24 * 60 * 60 * 1000);
      const last24hRows = memoryDb.data.filter(r => r[0] >= cutoffMs);
      const stats = calculateDataStats(last24hRows);
      const card = renderSummaryCard('📊 24-HOUR REPORT SUMMARY (38.47.85.28)', stats, 'Last 24 Hours');
      await bot.sendMessage(msg.chat.id, card, { parse_mode: 'HTML' });
    } catch (error) {
      log('Error executing /report_38 command:', error.message);
      await bot.sendMessage(msg.chat.id, `❌ Failed to render 24-hour report: <code>${escapeHtml(error.message)}</code>`, { parse_mode: 'HTML' });
    }
  }

  async function handleAllTime38Command(msg) {
    log(`User ${msg.from ? msg.from.username || msg.from.id : 'unknown'} requested /alltime_38 command.`);
    try {
      const stats = calculateDataStats(memoryDb.data);
      const card = renderSummaryCard('🌐 OVERALL STATISTICS REPORT (38.47.85.28)', stats, 'All Recorded History (30-Day Buffer)');
      await bot.sendMessage(msg.chat.id, card, { parse_mode: 'HTML' });
    } catch (error) {
      log('Error executing /alltime_38 command:', error.message);
      await bot.sendMessage(msg.chat.id, `❌ Failed to render overall report: <code>${escapeHtml(error.message)}</code>`, { parse_mode: 'HTML' });
    }
  }

  return {
    featureName: 'monitor-38-47-85-28',

    getCommands() {
      return [
        {
          command: 'livecheck_38',
          description: 'Check live status & metrics for server 38.47.85.28',
          handler: handleStatus38Command
        },
        {
          command: '24hsummary_38',
          description: 'Get 24-hour summary report (Avg/Max/Min) for 38.47.85.28',
          handler: handleReport38Command
        },
        {
          command: 'alltime_38',
          description: 'Get overall 30-day statistics (Avg/Max/Min) for 38.47.85.28',
          handler: handleAllTime38Command
        }
      ];
    },

    async startWatchers() {
      if (watcherIntervalTimer) clearInterval(watcherIntervalTimer);
      watcherIntervalTimer = setInterval(runPeriodicCheck, checkIntervalMs);
      log(`Started 15-min watcher for 38.47.85.28 (Interval: ${DEFAULT_INTERVAL_MINUTES}m).`);

      if (dailyCronIntervalTimer) clearInterval(dailyCronIntervalTimer);
      dailyCronIntervalTimer = setInterval(checkDaily7AmReport, 30 * 1000); // Check every 30 seconds for 7:00 AM WIB
      log('Started Daily 7 AM WIB scheduler timer for 38.47.85.28.');

      // Perform initial check on startup
      runPeriodicCheck().catch(err => log('Initial check error for 38.47.85.28:', err.message));
    },

    async stopWatchers() {
      if (watcherIntervalTimer) {
        clearInterval(watcherIntervalTimer);
        watcherIntervalTimer = null;
      }
      if (dailyCronIntervalTimer) {
        clearInterval(dailyCronIntervalTimer);
        dailyCronIntervalTimer = null;
      }
      log('Stopped watchers for 38.47.85.28.');
    }
  };
}

module.exports = {
  createFeature,
  evaluateServerHealth,
  parseMetricsOutput,
  calculateDataStats,
  pushDataTuple,
  memoryDb
};
