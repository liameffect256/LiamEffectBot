7
import 'dotenv/config';

import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from '@whiskeysockets/baileys';

import pino from 'pino';
import qrcode from 'qrcode-terminal';

const BOT_NAME = process.env.BOT_NAME || 'StreetCred AI';
const OWNER_NUMBER = (process.env.OWNER_NUMBER || '')
  .replace(/\D/g, '');

async function askStreetCredAI(userMessage) {
  if (!ai) {
    return 'StreetCred AI is currently being configured. Please try again later.';
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: userMessage,
      config: {
        systemInstruction:
          'You are StreetCred AI, a friendly multilingual assistant created by LiamEffect. ' +
          'You represent the StreetCred brand. Speak English, Luganda and other languages. ' +
          'Be helpful, respectful, conversational and honest. ' +
          'Never pretend to have performed actions you have not performed.'
      }
    });

    return response.text ||
      'Sorry, I could not generate a response. Please try again.';
  } catch (error) {
    console.error('StreetCred AI error:', error.message);
    return 'Sorry bro, StreetCred AI is having a little technical problem. Try again shortly.';
  }
}

async function startBot() {
  console.log(`Starting ${BOT_NAME}...`);

  const { state, saveCreds } = await useMultiFileAuthState(
    process.env.SESSION_FOLDER || 'auth_info_baileys'
  );

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' })
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('Scan this QR with your test WhatsApp:');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      console.log(`✅ ${BOT_NAME} connected!`);
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;

      if (code !== DisconnectReason.loggedOut) {
        console.log('Connection closed. Restart the bot to reconnect.');
      } else {
        console.log('WhatsApp logged out. Pair again.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const message of messages) {
      if (!message.message || message.key.fromMe) continue;

      const chat = message.key.remoteJid;
      if (!chat || chat === 'status@broadcast') continue;

      const sender = message.key.participant || chat;
      const senderNumber = sender.split('@')[0].replace(/\D/g, '');

      const isOwner =
        OWNER_NUMBER.length > 0 &&
        senderNumber === OWNER_NUMBER;

      const content = message.message;
      const text =
        content.conversation ||
        content.extendedTextMessage?.text ||
        content.imageMessage?.caption ||
        content.videoMessage?.caption ||
        '';

      const command = text.trim().toLowerCase();

      if (command === '.owner') {
        await sock.sendMessage(chat, {
          text: `🤖 ${BOT_NAME}\nCreated by LiamEffect\nPowered by StreetCred.`
        });
      }

      else if (command === '.menu' || command === '.help') {
        await sock.sendMessage(chat, {
          text:
            `🤖 ${BOT_NAME} MENU\n\n` +
            `.menu - Show commands\n` +
            `.help - Get help\n` +
            `.owner - About the creator\n` +
            (isOwner
              ? '\nOWNER COMMANDS\n.status - Check bot status\n.settings - Owner settings'
              : '')
        });
      }

      else if (command === '.status' && isOwner) {
        await sock.sendMessage(chat, {
          text: `✅ ${BOT_NAME} is online and connected.`
        });
      }

      else if (command === '.settings' && isOwner) {
        await sock.sendMessage(chat, {
          text:
            '🔐 OWNER SETTINGS\n\n' +
            'Owner access verified.\n' +
            'More controls are coming soon!'
        });
      }

      console.log('Message received:', chat);
    }
  });
}

startBot().catch((error) => {
  console.error('Bot startup error:', error);
});

import { GoogleGenAI } from '@google/genai';
