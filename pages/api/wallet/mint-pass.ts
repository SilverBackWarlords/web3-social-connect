import type { NextApiRequest, NextApiResponse } from 'next';
import { GoogleWalletPassFactory, UserPassProfile } from '../../../GoogleWalletPassFactory';

type ErrorResponse = { error: string };
type SuccessResponse = { success: boolean; url: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SuccessResponse | ErrorResponse>
) {
  // Enforce secure REST method operations
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed: Endpoint requires POST request routing parameters.' });
  }

  try {
    const { userId, fullName, verificationTier, cryptoWalletAddress } = req.body as UserPassProfile;

    // Validate request data fields
    if (!userId || !fullName || !verificationTier || !cryptoWalletAddress) {
      return res.status(400).json({ error: 'Missing Required Payload Properties: Data variables invalid.' });
    }

    // Initialize factory engine controller instance
    const factory = new GoogleWalletPassFactory();

    // Compute cryptographic JWT signature
    const signedJwtToken = factory.generatePassToken({
      userId,
      fullName,
      verificationTier,
      cryptoWalletAddress
    });

    const deepLinkTargetUrl = `https://pay.google.com/gp/v/save/${signedJwtToken}`;

    // Return the response configuration
    return res.status(200).json({
      success: true,
      url: deepLinkTargetUrl
    });

  } catch (error: any) {
    console.error('API ROUTE CRYPTO EXCEPTION:', error.message);
    return res.status(500).json({ error: `Internal Server Error: ${error.message}` });
  }
}
