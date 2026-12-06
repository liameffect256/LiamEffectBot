
import 'dotenv/config';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';

async function startBot() {
  console.log('🤖 Starting StreetCredBot...');

  const { state, saveCreds } =
    await useMultiFileAuthState(
      process.env.SESSION_FOLDER || 'auth_info_baileys'
    );

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('Scan this QR using your test WhatsApp:');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      console.log('✅ StreetCredBot connected!');
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;

      if (code !== DisconnectReason.loggedOut) {
        console.log('Connection closed. Reconnecting...');
        startBot();
      } else {
        console.log('Logged out. Please pair again.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const message of messages) {
      if (!message.message || message.key.fromMe) continue;

      const chat = message.key.remoteJid;
      console.log('New message received from:', chat);
    }
  });
}

startBot().catch(console.error);
