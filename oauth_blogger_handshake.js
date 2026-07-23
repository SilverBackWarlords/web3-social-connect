import fs from 'fs';
import readline from 'readline';
import { google } from 'googleapis';
import dotenv from 'dotenv';
dotenv.config();

const SCOPES = ['https://www.googleapis.com/auth/blogger'];
const TOKEN_PATH = './blogger_token.json';

const CLIENT_ID = process.env.BLOGGER_CLIENT_ID;
const CLIENT_SECRET = process.env.BLOGGER_CLIENT_SECRET;
const REDIRECT_URI = 'http://localhost:8080/';

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('❌ CONFIGURATION ERROR: Client ID or Secret missing from .env');
  process.exit(1);
}

const oAuth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

const authUrl = oAuth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: SCOPES,
  prompt: 'consent'
});

console.log('\n➡️  OPEN THIS AUTH URL IN YOUR CHROMENOOK BROWSER:\n\n', authUrl, '\n');

rl.question('Enter the complete redirect URL string (containing code=) from your address bar: ', async (urlInput) => {
  rl.close();
  try {
    const urlParams = new URL(urlInput.trim());
    const code = urlParams.searchParams.get('code');
    
    if (!code) throw new Error("Could not parse 'code' variable from string.");
    
    const { tokens } = await oAuth2Client.getToken(code);
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
    console.log('\n✅ PERMANENT OAUTH REFRESH TOKEN LOCKED TO DISK:', TOKEN_PATH);
  } catch (err) {
    console.error('❌ HANDSHAKE REJECTED:', err.message);
  }
});
