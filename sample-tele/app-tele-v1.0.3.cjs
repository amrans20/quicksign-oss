/*
  app-tele.cjs ->  The versioned file name exists only in my local folder. On the production server, I always manually remove the version number from the file name.
  Release notes
  - 1.0.0 Server Monitoring Telegram Feature Host. Enforces strict authorization
          for group -1003644476957, loads zero-dependency .env, manages Telegram
          polling recovery, and mounts monitor-server.cjs feature module.
  - 1.0.1 Mount monitor-38-47-85-28.cjs feature module for remote server 38.47.85.28 monitoring.
  - 1.0.2 Feature Host release for streamlined 4-command Telegram Bot menu.
  - 1.0.3 Feature Host update: reflect upgraded monitor-server-v1.0.3 commands.

=============================================================================
CODE ANATOMY & SEARCHABLE SECTIONS
=============================================================================
[SECTION:CONFIG]              Telegram, group, and environment configuration.
[SECTION:FEATURE_HOST]        Child module loading, command aggregation, and routing.
[SECTION:TELEGRAM]            Native command registration and inbound dispatch.
[SECTION:LIFECYCLE]           Error reporting and graceful shutdown.
=============================================================================
*/

'use strict';

// === [SECTION:CONFIG] ===
let TelegramBot = require('node-telegram-bot-api');
if (TelegramBot && TelegramBot.default && typeof TelegramBot.default === 'function') {
  TelegramBot = TelegramBot.default;
}
const fs = require('fs');
const path = require('path');

// Zero-dependency .env loader
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    for (const line of envContent.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const index = trimmed.indexOf('=');
      if (index > 0) {
        const key = trimmed.slice(0, index).trim();
        let val = trimmed.slice(index + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
} catch (_) {}

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!TELEGRAM_TOKEN) {
  console.error('CRITICAL ERROR: TELEGRAM_BOT_TOKEN is not set in environment or .env file. Aborting startup.');
  process.exit(1);
}

const AUTHORIZED_GROUP_ID = process.env.TELEGRAM_GROUP_ID || '-1003644476957';
const LOG_PATH = path.join(__dirname, 'app-tele.log');
const POLLING_RETRY_BASE_MS = 2 * 1000;
const POLLING_RETRY_MAX_MS = 60 * 1000;

const FEATURE_MODULES = Object.freeze([
  Object.freeze({
    modulePath: './monitor-server.cjs',
    defaultApiFeature: true
  }),
  Object.freeze({
    modulePath: './monitor-38-47-85-28.cjs',
    defaultApiFeature: true
  })
]);

function renderLogValue(value) {
  if (value instanceof Error) return value.stack || value.message || String(value);
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch (_) { return String(value); }
}

function log(...args) {
  const rendered = args
    .map(renderLogValue)
    .join(' ')
    .split(TELEGRAM_TOKEN).join('[redacted-telegram-token]');
  const line = '[' + new Date().toISOString() + '] ' + rendered + '\n';
  try { fs.appendFileSync(LOG_PATH, line); } catch (_) {}
  try { console.log(line.trimEnd()); } catch (_) {}
}

function isAuthorizedGroup(chat) {
  if (!chat || !['group', 'supergroup'].includes(chat.type)) return false;
  return String(chat.id) === String(AUTHORIZED_GROUP_ID);
}

const bot = new TelegramBot(TELEGRAM_TOKEN, {
  polling: {
    autoStart: false,
    interval: 300,
    params: { timeout: 30 }
  }
});

let shuttingDown = false;
let pollingFailureCount = 0;
let pollingRecoveryInFlight = false;
let featureBootstrapPromise = null;
let featureWatchersStarted = false;
const activeFeatures = [];
const commandRegistry = new Map();

function describeError(error) {
  if (error instanceof Error) return error.stack || error.message || String(error);
  if (typeof error === 'string') return error;
  return renderLogValue(error);
}

function telegramStatusCode(error) {
  const body = error && error.response && error.response.body;
  const value = body && typeof body === 'object'
    ? body.error_code
    : error && error.response && error.response.statusCode;
  const status = Number(value);
  return Number.isInteger(status) ? status : null;
}

function isTerminalPollingError(error) {
  const status = telegramStatusCode(error);
  return status === 401 || status === 403;
}

function schedulePollingRecovery(error) {
  if (shuttingDown || pollingRecoveryInFlight) return;
  pollingFailureCount++;
  if (isTerminalPollingError(error)) {
    log('CRITICAL: Terminal Telegram polling error (401/403). Exiting host.');
    process.exit(1);
    return;
  }
  const delay = Math.min(POLLING_RETRY_MAX_MS, POLLING_RETRY_BASE_MS * Math.pow(2, Math.min(pollingFailureCount - 1, 5)));
  log(`Scheduling Telegram polling restart in ${delay}ms (attempt #${pollingFailureCount}).`);
  setTimeout(() => {
    restartPolling();
  }, delay);
}

async function restartPolling() {
  if (shuttingDown || pollingRecoveryInFlight) return;
  pollingRecoveryInFlight = true;
  try {
    try { await bot.stopPolling({ cancel: true }); } catch (_) {}
    if (shuttingDown) { pollingRecoveryInFlight = false; return; }
    await bot.startPolling({ restart: true });
    await bootstrapTelegramFeatures();
    pollingFailureCount = 0;
    log('Telegram polling successfully started/recovered.');
  } catch (error) {
    log('Telegram polling restart failed:', describeError(error));
    pollingRecoveryInFlight = false;
    schedulePollingRecovery(error);
    return;
  }
  pollingRecoveryInFlight = false;
}

// === [SECTION:FEATURE_HOST] ===
function loadFeatureModules() {
  activeFeatures.length = 0;
  commandRegistry.clear();

  for (const config of FEATURE_MODULES) {
    const resolvedPath = path.resolve(__dirname, config.modulePath);
    try {
      const moduleExport = require(resolvedPath);
      const feature = moduleExport.createFeature({
        bot,
        log,
        authorizedGroupId: AUTHORIZED_GROUP_ID
      });
      activeFeatures.push(feature);

      if (typeof feature.getCommands === 'function') {
        const cmds = feature.getCommands();
        if (Array.isArray(cmds)) {
          for (const cmd of cmds) {
            commandRegistry.set(cmd.command.toLowerCase(), {
              handler: cmd.handler,
              description: cmd.description,
              feature: feature.featureName
            });
          }
        }
      }
      log(`Loaded feature module: ${feature.featureName} from ${config.modulePath}`);
    } catch (error) {
      log(`CRITICAL: Failed to load feature module ${config.modulePath}:`, describeError(error));
      process.exit(1);
    }
  }
}

async function registerBotCommands() {
  const commandsToRegister = [];
  for (const [cmd, entry] of commandRegistry.entries()) {
    commandsToRegister.push({
      command: cmd,
      description: entry.description || 'Server Monitor Command'
    });
  }
  try {
    await bot.setMyCommands(commandsToRegister);
    log(`Registered ${commandsToRegister.length} commands with Telegram API.`);
  } catch (error) {
    log('Warning: Failed to set bot commands with Telegram API:', describeError(error));
  }
}

async function bootstrapTelegramFeatures() {
  if (featureWatchersStarted) return;
  if (featureBootstrapPromise) return featureBootstrapPromise;

  featureBootstrapPromise = (async () => {
    for (const feature of activeFeatures) {
      if (typeof feature.startWatchers === 'function') {
        await feature.startWatchers();
        log(`Started watchers for feature: ${feature.featureName}`);
      }
    }
    featureWatchersStarted = true;
  })();

  try {
    await featureBootstrapPromise;
  } catch (error) {
    featureBootstrapPromise = null;
    throw error;
  }
}

// === [SECTION:TELEGRAM] ===
bot.on('message', async (msg) => {
  if (shuttingDown || !msg || !msg.text) return;
  if (!isAuthorizedGroup(msg.chat)) return;

  const text = msg.text.trim();
  if (!text.startsWith('/')) return;

  const parts = text.split(/\s+/);
  const rawCmd = parts[0].substring(1);
  const cmdName = rawCmd.split('@')[0].toLowerCase();

  const registered = commandRegistry.get(cmdName);
  if (registered && typeof registered.handler === 'function') {
    try {
      await registered.handler(msg, parts.slice(1));
    } catch (error) {
      log(`Error handling command /${cmdName}:`, describeError(error));
      try {
        await bot.sendMessage(msg.chat.id, `❌ Error executing /${cmdName}: ${error.message || 'Internal error'}`);
      } catch (_) {}
    }
  }
});

bot.on('polling_error', (error) => {
  log('Telegram polling error:', describeError(error));
  schedulePollingRecovery(error);
});

// === [SECTION:LIFECYCLE] ===
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`Shutdown initiated by signal ${signal}...`);

  for (const feature of activeFeatures) {
    if (typeof feature.stopWatchers === 'function') {
      try {
        await feature.stopWatchers();
      } catch (error) {
        log(`Error stopping watchers for feature ${feature.featureName}:`, describeError(error));
      }
    }
  }

  try { await bot.stopPolling({ cancel: true }); } catch (_) {}
  log('Host shutdown complete.');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Startup Initialization
(async () => {
  log('Initializing Server Monitoring Host (app-tele.cjs)...');
  loadFeatureModules();
  await registerBotCommands();
  await restartPolling();
})().catch((error) => {
  console.error('CRITICAL ERROR during startup:', describeError(error));
  process.exit(1);
});
