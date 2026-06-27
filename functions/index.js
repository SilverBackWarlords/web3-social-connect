const { onCall, onRequest } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { VertexAI } = require('@google-cloud/vertexai');
const pdf = require('pdf-parse');
const logger = require("firebase-functions/logger");

// Initialize core Firebase Admin environment
initializeApp();
const db = getFirestore();

/**
 * 🛠️ 1. RESEARCH AGENT
 * Triggered via callable web requests from your frontend React UI.
 * Extracts data from PDFs/TXT files and reads them via Vertex AI Gemini.
 */
exports.researchAgent = onCall({ region: "us-central1" }, async (request) => {
    // Lock down project credentials safely
    const vertexAI = new VertexAI({ project: process.env.GCLOUD_PROJECT || "web3-social-connect", location: "us-central1" });
    
    // Upgraded from deprecated 1.5 model to prevent quota deployment timeouts
    const generativeModel = vertexAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    try {
        const bucket = getStorage().bucket("web3-social-connect-research-vault");
        const [files] = await bucket.getFiles({ prefix: "research/" });
        
        const targetFile = files.find(f => f.name.endsWith('.pdf') || f.name.endsWith('.txt'));

        if (!targetFile) {
            return { status: "error", message: "Vault is empty. Please upload a PDF or TXT file to the storage bucket." };
        }

        const [content] = await targetFile.download();
        let textToAnalyze = "";

        if (targetFile.name.endsWith('.pdf')) {
            const pdfData = await pdf(content);
            textToAnalyze = pdfData.text;
        } else {
            textToAnalyze = content.toString();
        }
        
        const prompt = "Analyze this document for RCS DISTRIBUTION AND RETAIL, LLC and provide a 3-point Sovereign Intelligence summary: " + textToAnalyze.substring(0, 10000);
        const result = await generativeModel.generateContent(prompt);
        const response = await result.response;

        return {
            status: "success",
            fileName: targetFile.name,
            summary: response.candidates[0].content.parts[0].text
        };
    } catch (error) {
        logger.error("Research Agent Error:", error);
        return { status: "error", message: error.message };
    }
});

/**
 * 📡 2. SOVEREIGN TRANSMISSION LISTENERS (Replaces Dead Mastodon Webhook)
 * Automatically awakens whenever a user drops transaction data into your Firestore database.
 * Parses strings for valid Ethereum wallet profiles instantly.
 */
exports.onNewWalletTransmission = onDocumentCreated("transmissions/{docId}", async (event) => {
    const snapshot = event.data;
    if (!snapshot) return null;
    
    const data = snapshot.data();
    logger.info(`📡 Monitoring fresh pipeline transmission entry: ${event.params.docId}`);
    
    const contentToAnalyze = data.content || "";
    const walletRegex = /0x[a-fA-F0-9]{40}/;
    const walletFound = contentToAnalyze.match(walletRegex);

    if (walletFound) {
        const extractedAddress = walletFound[0];
        logger.info(`💎 Success: Valid Web3 Wallet Identified: ${extractedAddress}`);
        
        // Securely capture target metrics in Firestore
        await db.collection("user_wallets").doc(event.params.docId).set({
            wallet: extractedAddress,
            source: "firestore_native_transmission_pipeline",
            linked_at: new Date()
        }, { merge: true });
        
        logger.info("💾 Wallet safely backed up to secure system collections.");
    }
    return null;
});

exports.mintSilverbackSupport = onCall({ region: "us-central1" }, async (request) => {
    const userWallet = request.data?.walletAddress || "0xAnonymous";
    try {
        logger.info(`🦍 Sovereign Handshake initiated for: ${userWallet}`);
        const metadata = {
            status: "success",
            message: "Trust Established. Beacon Active.",
            nftName: "SilverbackGod Gorilla: Detroit-Africa Beacon",
            description: "Acknowledgment of Sovereign Support. The bridge is open.",
            attributes: [
                { "trait_type": "Origin", "value": "Detroit" },
                { "trait_type": "Destination", "value": "Africa" },
                { "trait_type": "Rank", "value": "Sovereign Supporter" }
            ],
            mintedAt: new Date().toISOString()
        };
        await db.collection("sovereign_beacons").doc(userWallet).set(metadata, { merge: true });
        logger.info(`💾 Secure local ledger record established for wallet: ${userWallet}`);
        return metadata;
    } catch (error) {
        logger.error("❌ Minting Error:", error.message);
        return { status: "error", message: "Handshake failed." };
    }
});

// --- Advanced System Exports ---
const advancedLogic = require('./advanced-logic');

exports.handleKYC = advancedLogic.handleKYC;
exports.bloggingService = advancedLogic.bloggingService;
exports.streamingService = advancedLogic.streamingService;
exports.gamingService = advancedLogic.gamingService;
