import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

export interface UserPassProfile {
  userId: string;
  fullName: string;
  verificationTier: 'Verified Member' | 'Elite VIP' | 'Founding Node';
  cryptoWalletAddress: string;
}

export class GoogleWalletPassFactory {
  private clientEmail: string;
  private privateKey: string;
  private issuerId: string;
  private classId: string;

  constructor() {
    this.clientEmail = process.env.GOOGLE_CLIENT_EMAIL || '';
    this.privateKey = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
    this.issuerId = process.env.GOOGLE_ISSUER_ID || '';
    this.classId = process.env.GOOGLE_PASS_CLASS_ID || '';

    if (!this.clientEmail || !this.privateKey || !this.issuerId) {
      throw new Error("CRITICAL CONFIGURATION ERROR: Credentials missing.");
    }
  }

  public generatePassToken(user: UserPassProfile): string {
    const issuedAt = Math.floor(Date.now() / 1000);
    const uniqueObjectId = `${this.issuerId}.${user.userId.replace(/[^a-zA-Z0-9-_]/g, '_')}`;

    const passObjectPayload = {
      id: uniqueObjectId,
      classId: this.classId,
      state: "ACTIVE",
      barcode: {
        type: "QR_CODE",
        value: `web3sc:auth:${user.cryptoWalletAddress}:${user.userId}`,
        alternateText: user.userId.substring(0, 12)
      },
      textModulesData: [
        { id: "account_id", header: "ACCOUNT ID", body: user.userId },
        { id: "verification_tier", header: "VERIFICATION TIER", body: user.verificationTier.toUpperCase() }
      ],
      infoModuleData: {
        labelValueRows: [{
          columns: [
            { label: "REGISTERED NAME", value: user.fullName },
            { label: "DIGITAL IDENTITY VAULT KEY", value: `${user.cryptoWalletAddress.substring(0, 6)}...${user.cryptoWalletAddress.substring(38)}` }
          ]
        }],
        showLastUpdateTime: true
      }
    };

    const claims = {
      iss: this.clientEmail,
      aud: "google",
      origins: ["https://web3-social-connect.web.app"],
      typ: "savetowallet",
      iat: issuedAt,
      payload: {
        genericObjects: [passObjectPayload]
      }
    };

    return jwt.sign(claims, this.privateKey, { algorithm: 'RS256' });
  }
}
