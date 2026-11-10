import { google } from 'googleapis';
import http from 'http';
import url from 'url';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const oauth2Client = new google.auth.OAuth2(
  process.env.BLOGGER_CLIENT_ID,
  process.env.BLOGGER_CLIENT_SECRET,
  'http://localhost:8080'
);

const scopes = ['https://www.googleapis.com/auth/blogger'];

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: scopes,
  prompt: 'consent'
});

console.log('\n🔗 Open this URL in your browser to authorize your current account:\n');
console.log(authUrl);
console.log('\nWaiting for authorization callback on port 8080...\n');

const server = http.createServer(async (req, res) => {
  if (req.url.indexOf('/?code=') > -1) {
    const qs = url.parse(req.url, true).query;
    res.end('Authentication successful! You can close this tab and return to your terminal.');
    server.close();

    try {
      const { tokens } = await oauth2Client.getToken(qs.code);
      fs.writeFileSync('blogger_token.json', JSON.stringify(tokens, null, 2));
      console.log('\n✅ Success! blogger_token.json has been overwritten with your new account credentials.');
    } catch (err) {
      console.error('\n❌ Error retrieving access token:', err.message);
    }
  }
}).listen(8080);
